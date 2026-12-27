import {
  BoxGeometry, Color, Float32BufferAttribute, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, Object3D, ShaderMaterial, Vector3, type BufferGeometry, type IUniform,
} from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { cubeFrag, cubeVert } from './shaders';

const vert = /* glsl */ `
  in vec3 aSide; // which way this corner of the bar is from the edge it runs along
  in float aAlong;
  uniform vec3 uAt;
  uniform float uSpan, uPixel, uWidth;
  out float vAlong, vNear;
  void main() {
    vec4 mid = viewMatrix * vec4(uAt, 1.0);
    // As thick on screen near as far, but never clumsy on a tiny cube.
    float w = min(uWidth * uPixel * -mid.z, uSpan * 0.16);
    vec4 mv = viewMatrix * vec4(uAt + position * uSpan + aSide * w * 0.5, 1.0);
    vAlong = aAlong;
    vNear = smoothstep(-0.55, 0.45, (mv.z - mid.z) / uSpan);
    gl_Position = projectionMatrix * mv;
  }
`;
const frag = /* glsl */ `
  precision highp float;
  in float vAlong, vNear;
  uniform vec3 uColor;
  uniform float uAlpha, uReach;
  void main() {
    float d = 0.5 - abs(vAlong) - uReach, w = max(fwidth(vAlong), 1e-4);
    float a = uAlpha * mix(0.28, 1.0, vNear) * (1.0 - smoothstep(-w, w, d));
    if (a < 0.01) discard;
    pc_fragColor = vec4(uColor, a);
    #include <colorspace_fragment>
  }
`;

/** The twelve edges of a unit cube as thin bars. Those along x own the corners, so nothing is drawn twice. */
function edges(): BufferGeometry {
  return mergeGeometries([0, 1, 2].flatMap((a) => [-0.5, 0.5].flatMap((p) => [-0.5, 0.5].map((q) => {
    const g = new BoxGeometry(2, 2, 2), side = g.getAttribute('position'), at: number[] = [], sides: number[] = [], along: number[] = [];
    for (let i = 0; i < side.count; i++) {
      const s = [side.getX(i), side.getY(i), side.getZ(i)], end = s[a]!, v = [0, 0, 0];
      v[a] = end * 0.5; v[(a + 1) % 3] = p; v[(a + 2) % 3] = q;
      if (a) s[a] = -end;
      at.push(...v); sides.push(...s); along.push(end * 0.5);
    }
    g.setAttribute('position', new Float32BufferAttribute(at, 3));
    g.setAttribute('aSide', new Float32BufferAttribute(sides, 3));
    g.setAttribute('aAlong', new Float32BufferAttribute(along, 1));
    return g;
  }))));
}

export interface Aim { cell: number; at: Vector3; cube: number; flagged: boolean; pressed: boolean; seed: number }

/** Marks the cube being pointed at when others cover it: brackets at its corners, and its flag once it has one. */
export class Reticle extends Object3D {
  /** Whether something is being marked. The marks themselves take a moment to come and go. */
  on = false;
  private cell = -1;
  private flagged = false;
  private alpha = 0;
  private span = 1;
  private speed = 0;
  private reach = 0.5;
  private red = 0;
  private readonly ghost: Mesh<InstancedBufferGeometry, ShaderMaterial>;
  private readonly lines: Mesh<BufferGeometry, ShaderMaterial>[];
  private readonly shared: Record<string, IUniform> = {
    uAt: { value: new Vector3() }, uSpan: { value: 1 }, uPixel: { value: 0.001 }, uReach: { value: 0.5 }, uAlpha: { value: 0 },
  };
  private readonly color = new Color();
  readonly plain = new Color('#fff');
  readonly flag = new Color('#f00');

  constructor(uniforms: Record<string, IUniform>, cube: BufferGeometry) {
    super();
    const g = edges(), over = { depthTest: false, depthWrite: false, transparent: true } as const;
    // A dark rim first, so that white shows on pale cubes too.
    this.lines = ([[4.6, new Color('#000'), 0.5], [2.4, this.color, 1]] as const).map(([width, color, strength], k) => {
      const alpha = { get value() { return own.alpha * strength; } }, own = this as unknown as { alpha: number };
      const m = new Mesh(g, new ShaderMaterial({ vertexShader: vert, fragmentShader: frag, uniforms: { ...this.shared, uAlpha: alpha, uWidth: { value: width }, uColor: { value: color } }, ...over }));
      m.renderOrder = 5 + k;
      return m;
    });
    const one = new InstancedBufferGeometry();
    one.index = cube.index;
    for (const n of ['position', 'normal']) one.setAttribute(n, cube.getAttribute(n));
    for (const n of ['iPos', 'iRot', 'iLook']) one.setAttribute(n, new InstancedBufferAttribute(new Float32Array(4), 4));
    one.instanceCount = 1;
    // Lit as if nothing stood around it.
    this.ghost = new Mesh(one, new ShaderMaterial({ vertexShader: cubeVert, fragmentShader: cubeFrag, uniforms: { ...uniforms, uAoPower: { value: 0 } }, ...over }));
    this.ghost.renderOrder = 4;
    for (const m of [this.ghost, ...this.lines]) { m.frustumCulled = false; this.add(m); }
    this.visible = false;
  }

  /** Forget everything at once, for a new board. */
  reset() { this.on = false; this.cell = -1; this.alpha = 0; this.visible = false; }
  marks(cell: number) { return this.on && this.cell === cell; }
  /** Still on its way somewhere. Breathing does not count. */
  get busy() { return this.on ? this.alpha < 1 || Math.abs(this.speed) > 0.05 : this.alpha > 0; }

  /** aim: what to mark, or null. pixel: how much of the world a CSS pixel covers at distance 1. */
  update(dt: number, time: number, aim: Aim | null, pixel: number, still: boolean) {
    this.on = !!aim;
    if (aim) {
      // Marks sit a little off what they mark.
      const goal = aim.cube * (aim.pressed ? 0.88 : 1.04);
      if (aim.cell !== this.cell) {
        this.cell = aim.cell;
        this.flagged = aim.flagged;
        this.red = aim.flagged ? 1 : 0;
        this.alpha = 0; this.speed = 0;
        this.span = goal * 1.2; this.reach = 0.5;
      } else if (aim.flagged !== this.flagged) {
        // A flag placed or taken away: the marks close, and the cube gives a little.
        this.flagged = aim.flagged;
        this.reach = 0.5;
        this.speed = -7;
      }
      if (still) { this.span = goal; this.speed = 0; this.alpha = 1; this.reach = 0.24; this.red = aim.flagged ? 1 : 0; }
      else {
        const h = dt / 2;
        for (let k = 0; k < 2; k++) { this.speed = (this.speed + (goal - this.span) * 520 * h) / (1 + 27 * h); this.span += this.speed * h; }
        this.alpha = Math.min(1, this.alpha + dt * 12);
        this.reach += (0.24 - this.reach) * (1 - Math.exp(-13 * dt));
        this.red += ((aim.flagged ? 1 : 0) - this.red) * (1 - Math.exp(-20 * dt));
      }
      (this.shared.uAt!.value as Vector3).copy(aim.at);
      const [pos, rot, look] = ['iPos', 'iRot', 'iLook'].map((n) => this.ghost.geometry.getAttribute(n) as InstancedBufferAttribute) as [InstancedBufferAttribute, InstancedBufferAttribute, InstancedBufferAttribute];
      pos.setXYZW(0, aim.at.x, aim.at.y, aim.at.z, 1);
      rot.setXYZW(0, 0, 0, 0, 1);
      look.setXYZW(0, 1, 0, 0, aim.seed);
      for (const a of [pos, rot, look]) a.needsUpdate = true;
    } else {
      this.alpha = still ? 0 : Math.max(0, this.alpha - dt * 10);
      if (!this.alpha) this.cell = -1;
    }
    this.visible = this.alpha > 0;
    if (!this.visible) return;
    this.color.copy(this.plain).lerp(this.flag, this.red);
    this.shared.uSpan!.value = this.span * (still ? 1 : 1 + 0.014 * Math.sin(time * 3.6));
    this.shared.uPixel!.value = pixel;
    this.shared.uReach!.value = this.reach;
    this.ghost.visible = this.red > 0.02;
    const look = this.ghost.geometry.getAttribute('iLook') as InstancedBufferAttribute;
    look.setW(0, Math.min(0.99, look.getW(0) % 1) + Math.round(this.red * this.alpha * 0.55 * 255));
  }
}
