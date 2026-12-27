import {
  BoxGeometry, BufferGeometry, Color, Data3DTexture, DynamicDrawUsage, Float32BufferAttribute, IcosahedronGeometry, CylinderGeometry,
  InstancedBufferAttribute, InstancedBufferGeometry, LinearFilter, Matrix4, Mesh, PlaneGeometry, Quaternion, RedFormat, Scene,
  ShaderMaterial, SphereGeometry, Vector2, Vector3, Vector4, WebGLRenderer, type IUniform,
} from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { FLAGGED, HIDDEN, OPEN, type Game, type GameEvent, type Move } from '../core/game';
import { coords } from '../core/topology';
import { Blast } from './blast';
import { ATLAS_COLS, ATLAS_ROWS, numberAtlas } from './glyphs';
import { Particles } from './particles';
import { Reticle, type Aim } from './reticle';
import { Rig, type Pad } from './rig';
import { LIFT, cubeFrag, cubeVert, mineFrag, mineVert, numberFrag, numberVert, roomFrag, roomVert } from './shaders';
import { CUBES, type CubeId, type Theme } from './themes';

export const CUBE = 0.9;
/** A cube of which less than this shows gets marks when it is pointed at. */
const HIDDEN_BELOW = 0.25;
/** Points along each edge of a face when working out how much of it shows. */
const SAMPLES = 6;
const SPECK = 0.15;
/** How solid a flag is, and one that is done with. */
const FLAG_SOLID = 0.62, FLAG_FAINT = 0.08;
// How much of a number can be hit, and how much of it is ink.
const SIZE = 0.72, DIGIT_W = 0.32, DIGIT_H = 0.49, PLATE = 0.32 * SIZE;
/** Height of the digits in their square, and the share of their size they keep close up. */
const INK = 10 / 24, LEAST = 0.68;
/** Where cubes have dissolved, as a share of the closest zoom, and how fast that goes. */
const VEIL = 0.76, STEEP = 4.2;
/** Numbers kept per cube. */
const BRICK = 14;
const smooth = (t: number) => { const x = Math.min(1, Math.max(0, t)); return x * x * (3 - 2 * x); };
/** What a cell currently looks like. Lags the rules while a cascade plays. */
const CLOSED = 0, CLEAR = 1, FLAG = 2, MINE = 3, COOL = 4;

export type Tone = 'plain' | 'safe' | 'danger';
export type Axis = 0 | 1 | 2;

export type Cue =
  | { t: 'open'; value: number; wave: number; i: number }
  | { t: 'flag'; on: boolean; i: number }
  | { t: 'defuse'; i: number }
  | { t: 'boom'; i: number }
  | { t: 'chain'; i: number }
  | { t: 'home' }
  | { t: 'photo' }
  | { t: 'cool'; k: number; i: number };

interface Pending { at: number; run: () => void }

export interface FrameStats { cpu: number[]; frame: number[] }

/** Draws one board and everything that happens to it. Holds no rules. */
export class Stage {
  readonly rig = new Rig();
  readonly renderer: WebGLRenderer;
  onCue: (c: Cue) => void = () => {};
  /** Filled only while a measurement is running. */
  stats: FrameStats | null = null;

  private readonly scene = new Scene();
  private readonly u: Record<string, IUniform>;
  private readonly particles: Particles;
  private theme!: Theme;
  private game: Game | null = null;

  private n = 0;
  private cells: readonly number[] = [];
  /** Cell index to position in the per-cell arrays. */
  private slot = new Int32Array(0);
  private grid = new Float32Array(0);
  private shown = new Uint8Array(0);
  private value = new Uint8Array(0);
  private hold = new Float32Array(0);
  private seed = new Float32Array(0);
  // Springs: cube scale, number scale, mine scale; then flag and glow blends; then position offset.
  private sc = new Float32Array(0); private scV = new Float32Array(0); private scT = new Float32Array(0);
  private sn = new Float32Array(0); private snV = new Float32Array(0); private snT = new Float32Array(0);
  private sm = new Float32Array(0); private smV = new Float32Array(0); private smT = new Float32Array(0);
  private fl = new Float32Array(0); private flT = new Float32Array(0);
  private gl = new Float32Array(0); private glT = new Float32Array(0);
  private tone = new Int8Array(0);
  private heat = new Float32Array(0);
  private wrong = new Uint8Array(0);
  private flip = new Float32Array(0);
  private off = new Float32Array(0); private offV = new Float32Array(0);
  private rise = new Float32Array(0);
  /** Progress towards a place in the group photo, and that place. */
  private photo = new Float32Array(0);
  private line: { u: number; v: number; gap: number }[] = [];

  private cubes!: Mesh<InstancedBufferGeometry, ShaderMaterial>;
  private glass!: Mesh<InstancedBufferGeometry, ShaderMaterial>;
  private flags: Record<'color' | 'depth', Mesh<InstancedBufferGeometry, ShaderMaterial>>[] = [];
  private numbers!: Mesh<InstancedBufferGeometry, ShaderMaterial>;
  private mines!: Mesh<InstancedBufferGeometry, ShaderMaterial>;
  private occ: Data3DTexture | null = null;
  private readonly cubeGeo: BufferGeometry;
  private readonly mineGeo: BufferGeometry;

  private time = 0;
  private pending: Pending[] = [];
  private blast: Blast | null = null;
  private pulses: { c: Vector3; age: number; speed: number }[] = [];
  private pitch = 1;
  private pitchGoal = 1;
  private hovered = -1;
  private focused = -1;
  private asked = -1;
  /** When each closed cube last returned after being out of the way. */
  private cameBack = new Float64Array(0);
  private hintCells = new Set<number>();
  private hintBecause = new Set<number>();
  private hintTone: Tone = 'plain';
  /** Cubes that stay full size around a buried hint. */
  private hintLens: Set<number> | null = null;
  /** Cubes in front of the keyboard cursor, shrunk so it is never out of sight. */
  private cut: Set<number> | null = null;
  private byKey = false;
  private secret = true;
  private readonly defused: number[] = [];
  private pressed = -1;
  private ended: 'won' | 'lost' | null = null;
  private win = 0;
  private flash = 0;
  private awake = 1;
  private lastDraw = 0;
  private lastNow = 0;
  private scale = 1;
  private slow = 0;
  private quick = 0;
  private lastInterval = 16;
  private size = { w: 1, h: 1 };
  private reducedMotion = false;
  private bookmark: ReturnType<Rig['bookmark']> | null = null;
  private readonly cubeColor = new Color();
  private readonly flagColor = new Color();
  private readonly faceColor = new Color();
  private readonly dangerColor = new Color();
  private readonly v = new Vector3();

  constructor(readonly canvas: HTMLCanvasElement) {
    this.renderer = new WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', stencil: false });
    this.renderer.info.autoReset = true;
    this.cubeGeo = new BoxGeometry(CUBE, CUBE, CUBE);
    this.mineGeo = mineGeometry();

    this.u = {
      uOcc: { value: null }, uOccSize: { value: new Vector3(1, 1, 1) }, uCenter: { value: new Vector3() },
      uLight: { value: new Vector3(0, 1, 0) }, uPitch: { value: 1 }, uAoPower: { value: 1 }, uTime: { value: 0 }, uVeil: { value: new Vector4(0, 0, 0, 1) },
      uFogColor: { value: new Color() }, uFog: { value: 0.4 }, uFogRange: { value: new Vector2(10, 20) },
      uCube: { value: this.cubeColor }, uShade: { value: new Color() }, uSun: { value: new Color() }, uRim: { value: new Color() },
      uFlag: { value: this.flagColor }, uFlagInk: { value: new Color() }, uGlow: { value: new Color() },
      uSafe: { value: new Color() }, uDanger: { value: this.dangerColor },
      uSunPower: { value: 1 }, uAmbient: { value: 0.5 }, uRimPower: { value: 0.3 },
      uWin: { value: 0 }, uFlash: { value: 0 },
      uPulse: { value: [new Vector4(), new Vector4(), new Vector4()] }, uPulseFade: { value: [0, 0, 0] },
      uMine: { value: new Color() }, uFace: { value: this.faceColor }, uStyle: { value: 0 },
      uAtlas: { value: numberAtlas() }, uGrid: { value: new Vector2(ATLAS_COLS, ATLAS_ROWS) },
      uColors: { value: Array.from({ length: 9 }, () => new Color()) }, uHalo: { value: new Color() }, uMono: { value: 0 },
      uSize: { value: SIZE }, uDigit: { value: new Vector2(LEAST, 0) },
      uTop: { value: new Color() }, uWall: { value: new Color() }, uFloor: { value: new Color() },
      uJoint: { value: new Color() }, uJointAlpha: { value: 0.1 }, uRoom: { value: 0 },
      uInvProj: { value: new Matrix4() }, uCamWorld: { value: new Matrix4() },
    };

    const room = new Mesh(new BufferGeometry(), new ShaderMaterial({
      vertexShader: roomVert, fragmentShader: roomFrag, uniforms: this.u, depthTest: false, depthWrite: false,
    }));
    room.geometry.setAttribute('position', new Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
    room.frustumCulled = false;
    room.renderOrder = -10;
    this.particles = new Particles(this.u);
    this.reticle = new Reticle(this.u, this.cubeGeo);
    this.scene.add(room, this.particles.shards, this.particles.smoke, this.reticle);
  }

  private readonly reticle: Reticle;

  dispose() { this.renderer.dispose(); }

  // ---------------------------------------------------------------- settings

  setTheme(t: Theme) {
    this.theme = t;
    this.reticle.plain.set(t.glow);
    this.reticle.flag.set(t.flag);
    const set = (k: string, c: string) => (this.u[k]!.value as Color).set(c);
    set('uTop', t.room[0]); set('uWall', t.room[1]); set('uFloor', t.room[2]); set('uFogColor', t.room[1]);
    set('uJoint', t.joint); set('uCube', t.cube); set('uShade', t.cubeShade); set('uSun', t.sun); set('uRim', t.rim);
    set('uFlag', t.flag); set('uFlagInk', t.flagInk); set('uGlow', t.glow); set('uSafe', t.safe); set('uDanger', t.danger);
    set('uMine', t.mine); set('uFace', t.face); set('uHalo', t.halo);
    t.numbers.forEach((c, k) => (this.u.uColors!.value as Color[])[k]!.set(c));
    this.u.uJointAlpha!.value = t.jointAlpha;
    this.u.uSunPower!.value = t.sunPower;
    this.u.uAmbient!.value = t.ambient;
    this.u.uRimPower!.value = t.rimPower;
    this.u.uFog!.value = t.fog;
    this.u.uRoom!.value = t.surface;
    this.particles.smokeColor.set(t.smoke);
    this.setCubes(this.material);
  }
  private material: CubeId = 'keys';
  /** The material tints the cubes but keeps them as light or dark as the theme wants, so numbers stay readable. */
  setCubes(id: CubeId) {
    this.material = id;
    this.cubeColor.set(this.theme.cube);
    const tint = { keys: null, crate: [1.42, 0.92, 0.46], steel: [0.68, 0.76, 0.84], ice: [0.42, 1.02, 1.5] }[id];
    if (tint) {
      const { r, g, b } = this.cubeColor, l = r * 0.2126 + g * 0.7152 + b * 0.0722;
      this.cubeColor.setRGB(Math.min(1, l * tint[0]!), Math.min(1, l * tint[1]!), Math.min(1, l * tint[2]!));
    }
    this.u.uStyle!.value = CUBES.indexOf(id);
    this.wake();
  }
  setReducedMotion(on: boolean) { this.reducedMotion = this.rig.reduced = this.particles.still = on; }
  setPlainNumbers(on: boolean) { this.u.uMono!.value = on ? 1 : 0; this.wake(); }

  resize(w: number, h: number, pad: Pad) {
    const same = this.size.w === w && this.size.h === h;
    if (!same) { this.size = { w, h }; this.applySize(); this.digits = w <= 640 ? 1.32 : 1; this.u.uSize!.value = SIZE * this.digits; }
    this.rig.resize(w, h, pad, same);
    this.wake();
  }
  private applySize() {
    const dpr = Math.min(devicePixelRatio || 1, 2) * this.scale;
    this.renderer.setPixelRatio(dpr);
    this.renderer.setSize(this.size.w, this.size.h, false);
  }
  get resolution() { return this.scale; }

  // ---------------------------------------------------------------- board

  /** Show a board. With intro, cubes gather from the middle outwards. */
  setGame(game: Game, intro = true) {
    this.game = game;
    const { cells, dims, size } = game.topo;
    const fresh = this.cells !== cells;
    this.cells = cells;
    const n = (this.n = cells.length);
    this.slot = new Int32Array(size).fill(-1);
    this.grid = new Float32Array(n * 3);
    const f = () => new Float32Array(n);
    this.done = new Uint8Array(n); this.faint = f();
    this.shown = new Uint8Array(n); this.value = new Uint8Array(n); this.tone = new Int8Array(n); this.wrong = new Uint8Array(n);
    this.hold = f(); this.seed = f(); this.heat = f(); this.flip = f(); this.rise = f(); this.photo = f(); this.line = [];
    this.sc = f(); this.scV = f(); this.scT = f(); this.sn = f(); this.snV = f(); this.snT = f();
    this.sm = f(); this.smV = f(); this.smT = f(); this.fl = f(); this.flT = f(); this.gl = f(); this.glT = f();
    this.off = new Float32Array(n * 3); this.offV = new Float32Array(n * 3);
    const c = [(dims[0] - 1) / 2, (dims[1] - 1) / 2, (dims[2] - 1) / 2] as const;
    (this.u.uCenter!.value as Vector3).set(...c);
    const reach = Math.hypot(...c) || 1;
    const quick = this.reducedMotion || !intro;
    cells.forEach((cell, k) => {
      this.slot[cell] = k;
      const p = coords(cell, dims);
      for (let a = 0; a < 3; a++) this.grid[k * 3 + a] = p[a as Axis] - c[a as Axis];
      this.seed[k] = ((Math.imul(cell + 1, 2654435761) >>> 0) % 1000) / 1000;
      const d = Math.hypot(this.grid[k * 3]!, this.grid[k * 3 + 1]!, this.grid[k * 3 + 2]!) / reach;
      this.hold[k] = quick ? 0 : this.time + d * 0.42 + this.seed[k]! * 0.09;
      const s = game.state[cell]!;
      this.shown[k] = s === OPEN ? CLEAR : s === FLAGGED ? FLAG : CLOSED;
      this.value[k] = game.values[cell]!;
      this.fl[k] = this.flT[k] = s === FLAGGED ? 1 : 0;
    });
    this.pending = [];
    this.blast = null;
    this.pulses = [];
    this.hovered = this.focused = this.pressed = this.asked = this.fresh = -1;
    this.hintCells.clear(); this.hintBecause.clear(); this.hintLens = this.cut = null;
    this.secret = true;
    this.defused.length = 0;
    this.particles.clear();
    this.reticle.reset();
    this.bookmark = null;
    this.ended = null;
    this.win = this.flash = 0;
    this.pitch = this.pitchGoal = 1;
    this.rig.drift = 0;
    this.rig.frame(this.v.set(dims[0], dims[1], dims[2]), fresh);
    this.rig.home();
    this.buildMeshes();
    this.retarget();
    this.cameBack.fill(-1e9);
  }

  private buildMeshes() {
    for (const m of [this.cubes, this.glass, ...this.flags.flatMap((f) => [f.color, f.depth]), this.numbers, this.mines]) if (m) { this.scene.remove(m); m.geometry.dispose(); }
    this.occ?.dispose();
    const [nx, ny, nz] = this.game!.topo.dims;
    const occ = new Data3DTexture(new Uint8Array((nx + 2) * (ny + 2) * (nz + 2)), nx + 2, ny + 2, nz + 2);
    occ.format = RedFormat;
    occ.minFilter = occ.magFilter = LinearFilter;
    occ.unpackAlignment = 1;
    this.occ = occ;
    this.u.uOcc!.value = occ;
    (this.u.uOccSize!.value as Vector3).set(nx + 2, ny + 2, nz + 2);

    const make = (geo: BufferGeometry, vertexShader: string, fragmentShader: string, rot: boolean, room: number, old?: Mesh) => {
      const g = new InstancedBufferGeometry();
      g.index = geo.index;
      g.setAttribute('position', geo.getAttribute('position'));
      if (geo.getAttribute('normal')) g.setAttribute('normal', geo.getAttribute('normal'));
      for (const name of rot ? ['iPos', 'iRot', 'iLook'] : ['iPos', 'iLook'])
        g.setAttribute(name, new InstancedBufferAttribute(new Float32Array(room * 4), 4).setUsage(DynamicDrawUsage));
      g.instanceCount = 0;
      const mat = (old?.material as ShaderMaterial | undefined) ?? new ShaderMaterial({ vertexShader, fragmentShader, uniforms: this.u });
      const m = new Mesh(g, mat);
      m.frustumCulled = false;
      this.scene.add(m);
      return m;
    };
    this.cubes = make(this.cubeGeo, cubeVert, cubeFrag, true, this.n * 2, this.cubes);
    // The same cubes when they dissolve. Drawn after the numbers, which leave their depth behind so that glass further away stays behind them.
    this.glass = make(this.cubeGeo, cubeVert, cubeFrag, true, this.n * 2, this.glass);
    this.glass.material.transparent = true;
    this.glass.material.depthWrite = false;
    this.glass.renderOrder = 2;
    // Flags can be seen through, but never through each other: their depth goes first, so only the nearest one is coloured.
    // Several layers of red are unreadable. Those that are done with come as a second, fainter coat over everything else.
    this.flags = [0, 1].map((k) => {
      const color = make(this.cubeGeo, cubeVert, cubeFrag, true, this.n, this.flags[k]?.color);
      const depth = new Mesh(color.geometry, this.flags[k]?.depth.material ?? new ShaderMaterial({ vertexShader: cubeVert, fragmentShader: cubeFrag, uniforms: this.u, colorWrite: false, transparent: true }));
      color.material.transparent = true;
      depth.frustumCulled = false;
      depth.renderOrder = 1.2 + k * 0.4;
      color.renderOrder = 1.4 + k * 0.4;
      this.scene.add(depth);
      return { color, depth };
    });
    this.bricks = new Float32Array(this.n * 2 * BRICK);
    this.mines = make(this.mineGeo, mineVert, mineFrag, true, this.n, this.mines);
    this.numbers = make(new PlaneGeometry(1, 1), numberVert, numberFrag, false, this.n, this.numbers);
    this.numbers.material.transparent = true;
    this.soup = new Float32Array(this.n * 8);
    this.soupSlot = new Int32Array(this.n);
    this.cameBack = new Float64Array(this.n);
    this.em = new Float32Array(this.n); this.emT = new Float32Array(this.n);
    this.depths = new Float32Array(this.n);
    this.order = [];
    this.numbers.renderOrder = 1;
  }

  // ---------------------------------------------------------------- view

  hover(i: number, byKey = false) {
    if (this.hovered === i && byKey === this.byKey) return;
    this.hovered = i;
    this.byKey = byKey;
    this.cut = this.clearing();
    this.retarget();
  }
  press(i: number) {
    if (this.pressed === i) return;
    this.pressed = i;
    this.retarget();
  }
  /** Light up what a number touches, without moving anything. */
  ask(i: number) {
    if (this.asked === i) return;
    this.asked = i;
    this.retarget();
  }
  /**
   * light: pointing at a number shows what it touches, and the other way round. solid: numbers can be clicked;
   * otherwise a click goes to the cube behind them. tidy: finished numbers go away.
   */
  setAids(light: boolean, solid: boolean, tidy: boolean) {
    Object.assign(this, { light, solid, tidy });
    if (this.game) this.retarget();
  }
  private light = false;
  private solid = false;
  private tidy = true;
  get focus() { return this.focused; }
  setFocus(i: number) {
    if (this.focused === i) return;
    if (i >= 0) {
      if (this.focused < 0) this.bookmark = this.rig.bookmark();
      this.rig.lookAt(this.place(this.slot[i]!, this.v, this.pitchGoal), 2.5 * this.pitchGoal);
    } else if (this.bookmark) {
      this.rig.restore(this.bookmark);
      this.bookmark = null;
    }
    this.focused = i;
    this.retarget();
  }
  setHint(cells: readonly number[], because: readonly number[], tone: Tone) {
    this.hintCells = new Set(cells);
    this.hintBecause = new Set(because);
    this.hintTone = tone;
    this.hintLens = null;
    this.cut = this.clearing();
    if (cells.length) this.pulse(cells[0]!, 7);
    this.retarget();
  }

  /** Turn the block so the hint can be seen. If it is buried, clear the cubes around it out of the way. */
  revealHint() {
    // Some hints and lessons are only about a number.
    const cells = [...(this.hintCells.size ? this.hintCells : this.hintBecause)], why = [...this.hintBecause];
    if (!cells.length) return;
    const { rig } = this;
    let best = { score: -Infinity, seen: 0, yaw: rig.yaw, pitch: rig.pitch };
    const look = (yaw: number, pitch: number, bonus = 0) => {
      const seen = cells.filter((c) => this.clearFrom(c, yaw, pitch)).length;
      const reasons = why.length ? why.filter((c) => this.clearFrom(c, yaw, pitch)).length / why.length : 0;
      const turn = Math.abs(((yaw - rig.yaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI) + Math.abs(pitch - rig.pitch);
      // Three-quarter views from above read best. Edge-on ones stack the numbers, and from below people get lost.
      const pose = 0.5 * Math.sin(2 * yaw) ** 2 - (pitch < 0 ? 0.8 : pitch < 0.3 ? 0.25 : 0) - (Math.abs(pitch) > 1.1 ? 0.3 : 0);
      const score = (seen ? 3 : 0) + seen / cells.length + reasons + pose + bonus - turn * 0.4;
      if (score > best.score) best = { score, seen, yaw, pitch };
    };
    // Whoever can already see it keeps their view.
    look(rig.yaw, rig.pitch, 1.2);
    for (let k = 0; k < 16; k++) for (const p of [-0.6, 0.15, 0.5, 0.9]) look(rig.yaw + (k * Math.PI) / 8, p);
    if (best.yaw !== rig.yaw || best.pitch !== rig.pitch) rig.face(best.yaw, best.pitch);
    if (!best.seen) {
      const near = new Set(cells);
      for (const n of why) for (const c of this.game!.topo.neighbors[n]!) near.add(c);
      this.hintLens = near;
      this.retarget();
    }
  }

  /** Is the way from a cell towards a viewer in this direction free of closed cubes? */
  private clearFrom(cell: number, yaw: number, pitch: number) { return !this.along(cell, yaw, pitch, true).length; }
  /** Closed cubes that stand between the viewer and something they are being asked to look at. */
  private clearing(): Set<number> | null {
    if (!this.game || this.focused >= 0) return null;
    const watch = this.hintLens ? [] : [...this.hintBecause].slice(0, 3);
    if (this.byKey && this.hovered >= 0) watch.push(this.hovered);
    const out = new Set<number>();
    const e = this.rig.camera.matrixWorld.elements, mid = this.u.uCenter!.value as Vector3;
    for (const w of watch) {
      // Look from the middle of the number and from its corners, so nothing half covers it either.
      const p = coords(w, this.game.topo.dims);
      const x = e[12]! / this.pitch + mid.x - p[0], y = e[13]! / this.pitch + mid.y - p[1], z = e[14]! / this.pitch + mid.z - p[2], l = Math.hypot(x, y, z);
      for (const [a, b] of [[0, 0], [-0.24, -0.28], [0.24, -0.28], [-0.24, 0.28], [0.24, 0.28]] as const)
        for (const c of this.ray(w, [x / l, y / l, z / l], false, [e[0]! * a + e[4]! * b, e[1]! * a + e[5]! * b, e[2]! * a + e[6]! * b])) if (!this.hintCells.has(c)) out.add(c);
    }
    return out.size ? out : null;
  }
  private along(cell: number, yaw: number, pitch: number, firstOnly: boolean) {
    const cp = Math.cos(pitch);
    return this.ray(cell, [Math.sin(yaw) * cp, Math.sin(pitch), Math.cos(yaw) * cp], firstOnly);
  }
  private ray(cell: number, [x, y, z]: readonly [number, number, number], firstOnly: boolean, [ox, oy, oz]: readonly [number, number, number] = [0, 0, 0]) {
    const g = this.game!, d = g.topo.dims, p = coords(cell, d), hit: number[] = [];
    for (let t = 0.3; t < d[0] + d[1] + d[2]; t += 0.2) {
      const a = Math.round(p[0] + ox + x * t), b = Math.round(p[1] + oy + y * t), c = Math.round(p[2] + oz + z * t);
      if (a < 0 || b < 0 || c < 0 || a >= d[0] || b >= d[1] || c >= d[2]) { if (t < 1) continue; break; }
      const i = a + d[0] * (b + d[1] * c);
      if (i !== cell && g.topo.present[i] && g.state[i] !== OPEN && !this.done[this.slot[i]!]) { hit.push(i); if (firstOnly) break; }
    }
    return hit;
  }
  setSpread(s: number) {
    this.pitchGoal = 1 + s;
    const d = this.game!.topo.dims;
    this.rig.frame(this.v.set(d[0], d[1], d[2]).multiplyScalar(1 + s * 0.8));
    this.wake();
  }
  /** Popped back a moment ago, perhaps under a click that was meant for what was behind it. */
  justBack(cell: number) { return performance.now() - this.cameBack[this.slot[cell]!]! < 350; }

  /** Can the player point at this cell right now? */
  reachable(cell: number): boolean {
    const g = this.game;
    if (!g || this.slot[cell] === undefined || this.slot[cell]! < 0) return false;
    if (g.state[cell] === OPEN) return g.values[cell]! > 0 && !this.spent(cell) && (this.focused < 0 || cell === this.focused || this.snT[this.slot[cell]!]! > 0.4);
    if (this.focused >= 0) return this.hintCells.has(cell) || g.topo.neighbors[this.focused]!.includes(cell);
    return !this.hintLens || this.hintLens.has(cell);
  }

  private spent(cell: number) {
    if (!this.tidy) return false;
    const g = this.game!;
    let flags = 0;
    for (const n of g.topo.neighbors[cell]!) {
      if (g.state[n] === HIDDEN) return false;
      if (g.state[n] === FLAGGED) flags++;
    }
    return g.spec.mode === 'sweep' || flags === g.values[cell];
  }

  /** A flag that nothing undecided depends on any more: no closed cube touches it, or any number beside it. */
  private settled(cell: number) {
    const g = this.game!, { neighbors } = g.topo, closed = (n: number) => g.state[n] === HIDDEN;
    return neighbors[cell]!.every((n) => !closed(n) && (g.state[n] !== OPEN || !g.values[n] || !neighbors[n]!.some(closed)));
  }
  /** Which flags are done with, and how far each has faded. */
  private done = new Uint8Array(0);
  private faint = new Float32Array(0);

  /** Recompute what every cell is heading for. Runs on changes, not every frame. */
  private retarget() {
    const g = this.game;
    if (!g) return;
    const { neighbors } = g.topo;
    const lit = new Set<number>();
    const touching = new Set<number>();
    const lens = !this.light ? -1 : this.focused >= 0 ? this.focused : this.asked >= 0 ? this.asked : this.hovered >= 0 && g.state[this.hovered] === OPEN ? this.hovered : -1;
    if (lens >= 0) for (const n of neighbors[lens]!) if (g.state[n] !== OPEN) lit.add(n);
    if (this.light && this.hovered >= 0 && g.state[this.hovered] !== OPEN) for (const n of neighbors[this.hovered]!) touching.add(n);
    const focusNear = this.focused >= 0 ? new Set(neighbors[this.focused]!) : null;
    const compare = new Set<number>();
    if (focusNear) for (const c of focusNear) if (g.state[c] !== OPEN) for (const n of neighbors[c]!) compare.add(n);

    for (let k = 0; k < this.n; k++) {
      const cell = this.cells[k]!;
      const look = this.shown[k]!;
      const closed = look === CLOSED || look === FLAG;

      let cube = 0;
      if (closed) {
        cube = 1;
        if (this.ended === 'lost' && !this.secret) cube = look === FLAG ? 0.96 : SPECK * 1.3;
        else if (this.cut?.has(cell)) cube = SPECK;
        else if (focusNear) cube = focusNear.has(cell) || this.hintCells.has(cell) ? 1 : SPECK * 0.55;
        else if (this.hintLens && !this.hintLens.has(cell)) cube = SPECK;
        else if (this.pressed === cell) cube = 0.9;
      }
      if (closed && cube > 0.5 && this.scT[k]! < 0.5) this.cameBack[k] = performance.now();
      this.scT[k] = cube;

      let num = 0;
      if (look === CLEAR && this.value[k]) {
        num = this.ended === 'won' ? 0 : this.ended === 'lost' && !this.secret ? 0.5 : this.spent(cell) ? 0 : 1;
        if (focusNear) num = cell === this.focused || (num && compare.has(cell)) ? 1 : 0;
        if (this.hintBecause.has(cell)) num = 1;
      }
      // Numbers never change size while they are read. What stands out does so by contrast.
      this.snT[k] = num;
      this.emT[k] = cell === this.focused || cell === this.asked || this.hintBecause.has(cell) ? 1 : cell === this.hovered || touching.has(cell) ? 0.5 : 0;
      this.smT[k] = look === MINE || look === COOL ? 1 : 0;

      this.flT[k] = look === FLAG ? 1 : 0;
      this.done[k] = look === FLAG && this.settled(cell) ? 1 : 0;
      this.tone[k] = 0;
      let glow = 0;
      if (closed) {
        if (this.wrong[k]) { glow = 0.9; this.tone[k] = 2; }
        else if (this.hintCells.has(cell)) { glow = 1; this.tone[k] = this.hintTone === 'safe' ? 1 : this.hintTone === 'danger' ? -1 : 0; }
        else if (this.hovered === cell) glow = 0.75;
        else if (lit.has(cell)) glow = this.focused >= 0 ? 0.12 : 0.7;
      }
      this.glT[k] = this.ended === 'won' ? 0 : glow;
    }
    this.wake();
  }

  private wake() { this.awake = 1; }

  // ---------------------------------------------------------------- events

  /** Play what a move did, after a while if need be. Safe to call again before the last one has finished. */
  play(move: Move, origin: number, later = 0) {
    const last = move.reduce((m, e) => (e.t === 'open' ? Math.max(m, e.wave) : m), 0);
    const gap = this.reducedMotion ? 0 : Math.min(0.04, 0.36 / Math.max(1, last));
    let opened = 0;
    if (move.some((e) => e.t === 'flag' && e.on && e.i === origin)) this.fresh = origin;
    for (const e of move) {
      const wave = e.t === 'open' ? e.wave : 0;
      if (e.t === 'open') opened++;
      const jitter = wave ? this.seed[this.slot[e.t === 'won' ? 0 : e.i]!]! * gap * 0.9 : 0;
      const at = this.time + (this.reducedMotion ? 0 : later) + (e.t === 'won' ? last * gap + 0.35 : wave * gap + jitter);
      if (e.t !== 'won' && at <= this.time) this.apply(e, origin);
      else this.pending.push({ at, run: () => this.apply(e, origin) });
    }
    if (opened > 14) this.pulse(origin, 9);
    this.pending.sort((a, b) => a.at - b.at);
    this.retarget();
  }

  private pulse(cell: number, speed: number) {
    if (this.reducedMotion) return;
    this.pulses.unshift({ c: this.place(this.slot[cell]!, new Vector3()).clone(), age: 0, speed });
    this.pulses.length = Math.min(3, this.pulses.length);
  }

  private apply(e: GameEvent, origin: number) {
    if (e.t === 'won') return this.celebrate(origin);
    const k = this.slot[e.i]!;
    const p = this.place(k, this.v);
    switch (e.t) {
      case 'open':
        this.shown[k] = CLEAR;
        // Later moves may have changed the number while this one was still on its way.
        this.value[k] = this.game!.values[e.i]!;
        this.hold[k] = 0;
        this.scV[k] = 5;
        if (!this.reducedMotion)
          this.particles.burst(p.x, p.y, p.z, this.time, this.cubeColor, e.wave === 0 ? { shards: 10, smoke: 0, power: 4.6 } : { shards: 4, smoke: 0, power: 3.4 });
        this.nudge(k, e.wave === 0 ? 0.8 : 0.2);
        this.onCue({ t: 'open', value: e.value, wave: e.wave, i: e.i });
        break;
      case 'flag':
        this.shown[k] = e.on ? FLAG : CLOSED;
        this.scV[k] = e.on ? 7 : -5;
        this.onCue({ t: 'flag', on: e.on, i: e.i });
        break;
      case 'defuse':
        this.defused.push(k);
        this.shown[k] = COOL;
        this.sm[k] = 0.4; this.smV[k] = 9;
        this.particles.burst(p.x, p.y, p.z, this.time, this.cubeColor, { shards: this.reducedMotion ? 0 : 8, smoke: 0, power: 3.6 });
        this.nudge(k, 1);
        this.onCue({ t: 'defuse', i: e.i });
        this.after(0.32, () => {
          this.shown[k] = CLEAR;
          this.value[k] = this.game!.values[e.i]!;
          this.rise[k] = 0.001;
          this.retarget();
        });
        break;
      case 'value':
        this.flip[k] = Math.PI;
        this.after(0.13, () => { this.value[k] = this.game!.values[e.i]!; this.retarget(); });
        break;
      case 'boom':
        this.explode(e.i, e.cause === 'opened');
        break;
    }
    this.retarget();
  }

  private after(s: number, run: () => void) {
    this.pending.push({ at: this.time + s, run });
    this.pending.sort((a, b) => a.at - b.at);
  }

  /** Neighbouring cubes recoil from an opened one. */
  private nudge(k: number, power: number) {
    if (this.reducedMotion) return;
    const g = this.grid;
    for (const n of this.game!.topo.neighbors[this.cells[k]!]!) {
      const j = this.slot[n]!;
      const dx = g[j * 3]! - g[k * 3]!, dy = g[j * 3 + 1]! - g[k * 3 + 1]!, dz = g[j * 3 + 2]! - g[k * 3 + 2]!;
      const s = power / (dx * dx + dy * dy + dz * dz);
      this.offV[j * 3]! += dx * s; this.offV[j * 3 + 1]! += dy * s; this.offV[j * 3 + 2]! += dz * s;
    }
  }

  private explode(cell: number, isMine: boolean) {
    const k = this.slot[cell]!;
    const c = this.place(k, new Vector3()).clone();
    this.onCue({ t: 'boom', i: cell });
    this.flash = this.reducedMotion ? 0 : 0.85;
    this.rig.shake(1);
    this.particles.burst(c.x, c.y, c.z, this.time, this.dangerColor, { shards: 60, smoke: 46, power: 13, size: 0.24, puff: 2.2 });
    this.shown[k] = isMine ? MINE : CLOSED;
    this.heat[k] = 1;
    this.wrong[k] = isMine ? 0 : 1;
    this.sc[k] = 0;
    const finish = () => { this.ended = 'lost'; this.retarget(); };
    if (this.reducedMotion) return finish();

    const ids: number[] = [];
    const home: number[] = [];
    for (let j = 0; j < this.n; j++)
      if (this.shown[j] !== CLEAR || this.value[j]) {
        ids.push(j);
        const p = this.place(j, this.v);
        home.push(p.x, p.y, p.z);
      }
    this.off.fill(0); this.offV.fill(0);
    this.blast = new Blast(Int32Array.from(ids), Float32Array.from(home), c.toArray(), this.rig.distance * 0.2, Math.random);
    this.after(Blast.FLIGHT, () => { this.onCue({ t: 'home' }); finish(); });
  }

  /** The other mines, going off one after another from where it started. */
  showMines() {
    const g = this.game!, from = this.place(this.slot[g.detonated]!, new Vector3()).clone();
    const others = [...Array(this.n).keys()].filter((j) => this.cells[j] !== g.detonated && (g.mines[this.cells[j]!] || g.state[this.cells[j]!] === FLAGGED))
      .map((j) => ({ j, d: this.place(j, this.v).distanceTo(from) })).sort((a, b) => a.d - b.d);
    const gap = this.reducedMotion ? 0 : Math.min(0.09, 1.6 / Math.max(1, others.length));
    others.forEach(({ j }, order) => this.after(order * gap, () => {
      const i = this.cells[j]!;
      if (g.state[i] === FLAGGED) this.wrong[j] = g.mines[i] ? 0 : 1;
      else {
        this.shown[j] = MINE;
        this.sm[j] = 0.3; this.smV[j] = 8;
        const s = this.place(j, this.v);
        if (!this.reducedMotion) {
          this.particles.burst(s.x, s.y, s.z, this.time, this.cubeColor, { shards: others.length > 60 ? 4 : 7, smoke: 5, power: 5, puff: 1.1 });
          this.nudge(j, 2.2);
          this.rig.shake(0.12);
        }
        if (order < 14 || order % 4 === 0) this.onCue({ t: 'chain', i });
      }
      this.retarget();
    }));
    this.after(others.length * gap + 0.25, () => { this.secret = false; this.retarget(); });
  }

  /** Rows for the group photo, no wider or taller than the block was. */
  private arrange(who: number[]) {
    const [nx, ny, nz] = this.game!.topo.dims;
    const wide = Math.hypot(nx, nz) * 0.86, tall = Math.max(3, ny);
    let least = 1;
    while (Math.ceil(who.length / least) * wide > tall * least * 1.02 && least < who.length) least++;
    // Nobody stands alone in the back row if a slightly wider one avoids it.
    let cols = who.length === 4 ? 2 : least;
    if (who.length > 4) for (let c = least, miss = Infinity; c < least + 3; c++) { const m = (c - (who.length % c)) % c; if (m < miss) { miss = m; cols = c; } }
    const rows = Math.ceil(who.length / cols), gap = Math.min(1.25, wide / cols, (tall * 1.1) / rows);
    // Step in closer when only a few turned up.
    const close = Math.min(1.05, Math.max(0.5, (Math.hypot(Math.min(cols, who.length), rows) * gap * 0.92) / Math.hypot(nx, ny, nz)));
    const stagger = Math.min(0.03, 0.7 / who.length), pause = this.reducedMotion ? 0 : 0.8;
    this.after(pause + stagger * who.length + 0.3, () => this.rig.home(this.size.w < this.size.h ? close * 1.12 : close));
    who.forEach((k, i) => {
      const row = Math.floor(i / cols), inRow = Math.min(cols, who.length - row * cols);
      this.line[k] = { u: ((i % cols) - (inRow - 1) / 2) * gap, v: ((rows - 1) / 2 - row) * gap * 1.16, gap: Math.min(1.04, gap * 0.9) };
      this.after(pause + i * stagger, () => { this.photo[k] = 0.001; });
    });
    // Say cheese.
    this.after(pause + stagger * who.length + (this.reducedMotion ? 0.3 : 1.15), () => { if (!this.reducedMotion) this.flash = 1; this.onCue({ t: 'photo' }); });
  }

  private celebrate(origin: number) {
    this.ended = 'won';
    this.setHint([], [], 'plain');
    this.focused = -1;
    this.bookmark = null;
    this.setSpread(0);
    this.rig.home(1.05);
    if (!this.reducedMotion) this.rig.drift = 0.16;
    const from = this.place(this.slot[origin]!, new Vector3()).clone();
    // In Defuse the mines have left the block by now. They come back for the photo.
    const who = this.game!.spec.mode === 'sweep'
      ? [...new Set([...this.defused, ...Array(this.n).keys()])].slice(0, this.game!.spec.mines)
      : [...Array(this.n).keys()].filter((k) => this.game!.mines[this.cells[k]!]);
    // Whatever else is still standing goes: harmless cubes in Defuse, or a cascade that had not finished.
    const invited = new Set(who);
    for (let k = 0; k < this.n; k++) if (!invited.has(k)) this.shown[k] = CLEAR;
    const left = who
      .map((k) => ({ k, d: this.place(k, this.v).distanceTo(from) })).sort((a, b) => a.d - b.d);
    const gap = this.reducedMotion ? 0 : Math.min(0.09, 1.5 / Math.max(1, left.length));
    left.forEach(({ k }, order) => this.after(order * gap, () => {
      this.shown[k] = COOL;
      this.sm[k] = 0.2; this.smV[k] = 9;
      const p = this.place(k, this.v);
      this.particles.burst(p.x, p.y, p.z, this.time, this.faceColor, { shards: this.reducedMotion ? 0 : 7, smoke: 0, power: 4.5 });
      if (order < 24 || order % 3 === 0) this.onCue({ t: 'cool', k: Math.min(order, 24), i: this.cells[k]! });
      this.retarget();
    }));
    this.after(left.length * gap, () => this.arrange(left.map(({ k }) => k).sort((a, b) => this.grid[b * 3 + 1]! - this.grid[a * 3 + 1]!)));
    this.retarget();
  }

  /** Draw everything again after the graphics came back. */
  refresh() { this.retarget(); }

  /** Undo the look of a loss after the rules have been rewound. */
  recover() {
    const g = this.game!;
    this.blast = null;
    this.pending = [];
    this.ended = null;
    this.secret = true;
    this.wrong.fill(0);
    this.heat.fill(0);
    this.cells.forEach((cell, k) => {
      const s = g.state[cell]!;
      this.shown[k] = s === OPEN ? CLEAR : s === FLAGGED ? FLAG : CLOSED;
      this.value[k] = g.values[cell]!;
    });
    this.retarget();
  }

  // ---------------------------------------------------------------- space

  private place(k: number, out: Vector3, pitch = this.pitch) {
    return out.set(this.grid[k * 3]! * pitch, this.grid[k * 3 + 1]! * pitch, this.grid[k * 3 + 2]! * pitch);
  }

  /** A cube that is pointed at but hardly shows is marked over what covers it. Any other says enough by lighting up. */
  private trace(dt: number) {
    const i = this.hovered, k = this.slot[i] ?? -1, g = this.game!, flagged = g.state[i] === FLAGGED;
    let aim: Aim | null = null;
    if (i >= 0 && !this.byKey && this.focused < 0 && !this.ended && !this.blast && g.state[i] !== OPEN && (flagged || this.scT[k]! > 0.8)) {
      // Marks that are there stay a little longer, so that they do not flicker while the block turns.
      if (this.showing(k) < (this.reticle.marks(i) ? HIDDEN_BELOW + 0.05 : HIDDEN_BELOW))
        aim = { cell: i, at: this.place(k, this.v), cube: CUBE, flagged, pressed: this.pressed === i, seed: this.seed[k]! };
    }
    this.reticle.update(dt, this.time, aim, (2 * Math.tan((this.rig.camera.fov * Math.PI) / 360)) / this.size.h, this.reducedMotion);
  }

  /** How much of a cube's outline is not covered by other cubes, from 0 to 1. */
  private showing(k: number): number {
    const e = this.rig.camera.matrixWorld.elements, eye = [e[12]!, e[13]!, e[14]!] as const, half = CUBE / 2, at = this.place(k, this.v).toArray();
    const to = at.map((v, a) => v - eye[a]!), far = Math.hypot(...to);
    // Only cubes that come close to the line of sight can be in the way.
    const inWay: number[][] = [];
    for (let o = 0; o < this.n; o++) {
      const cell = this.cells[o]!;
      if (o === k || this.game!.state[cell] === OPEN || this.done[o] || this.scT[o]! < 0.5) continue;
      const c = [0, 1, 2].map((a) => this.grid[o * 3 + a]! * this.pitch - eye[a]!), along = (c[0]! * to[0]! + c[1]! * to[1]! + c[2]! * to[2]!) / far;
      if (along <= 0 || along > far + CUBE || c[0]! ** 2 + c[1]! ** 2 + c[2]! ** 2 - along * along > 3 * CUBE * CUBE) continue;
      if (!this.held(o) && this.near(-(c[0]! * e[8]! + c[1]! * e[9]! + c[2]! * e[10]!)) < 0.5) continue;
      inWay.push(c);
    }
    if (!inWay.length) return 1;
    let seen = 0, all = 0;
    for (let a = 0; a < 3; a++) {
      const side = -Math.sign(to[a]!), b = (a + 1) % 3, c = (a + 2) % 3;
      // This face, seen from the front?
      if (Math.abs(to[a]!) <= half) continue;
      for (let m = 0; m < SAMPLES * SAMPLES; m++) {
        const d = [0, 0, 0];
        d[a] = to[a]! + side * half;
        d[b] = to[b]! + (((m % SAMPLES) + 0.5) / SAMPLES - 0.5) * CUBE;
        d[c] = to[c]! + ((Math.floor(m / SAMPLES) + 0.5) / SAMPLES - 0.5) * CUBE;
        // A face at a slant takes up less of the view.
        const share = Math.abs(d[a]!) / Math.hypot(...d) ** 3;
        all += share;
        if (!inWay.some((q) => {
          let enter = 0, leave = 0.999;
          for (let x = 0; x < 3; x++) { const p = (q[x]! - half) / d[x]!, r = (q[x]! + half) / d[x]!; enter = Math.max(enter, Math.min(p, r)); leave = Math.min(leave, Math.max(p, r)); }
          return enter < leave;
        })) seen += share;
      }
    }
    return all ? seen / all : 1;
  }

  /**
   * Cell under a point in normalised device coordinates, or -1. What is seen there is what is meant, so a crack leads
   * to the cube behind it. blunt: for fingers, which are wider than any crack, cubes count as closed up.
   */
  pick(nx: number, ny: number, blunt = false): number {
    const wide = Math.min(this.pitch * 0.5, CUBE * 0.5 + 0.09);
    let i = blunt ? -1 : this.hit(nx, ny, CUBE / 2);
    if (i < 0) i = this.hit(nx, ny, wide);
    // A flag that is done with is only meant when there is nothing else.
    if (i < 0) i = this.hit(nx, ny, wide, true);
    if (i !== this.fresh) this.fresh = -1;
    return i;
  }
  /** The flag placed last. It may be done with at once, but clicks do not go through it until the pointer has left it. */
  private fresh = -1;
  private hit(nx: number, ny: number, half: number, all = false): number {
    if (!this.game || this.ended || this.blast) return -1;
    const cam = this.rig.camera;
    const o = cam.position;
    const d = this.v.set(nx, ny, 0.5).unproject(cam).sub(o).normalize();
    const e = cam.matrixWorld.elements;
    let best = -1, near = Infinity, number = -1, ink = Infinity, solid = Infinity;
    for (let k = 0; k < this.n; k++) {
      const cell = this.cells[k]!;
      const open = this.game.state[cell] === OPEN;
      if (!all && this.done[k] && cell !== this.fresh) continue;
      if (open && (!this.solid || (!this.value[k] && !this.game.values[cell]))) continue;
      const px = this.grid[k * 3]! * this.pitch - o.x, py = this.grid[k * 3 + 1]! * this.pitch - o.y, pz = this.grid[k * 3 + 2]! * this.pitch - o.z;
      const along = px * d.x + py * d.y + pz * d.z;
      if (along <= 0 || along - 1 - LIFT > near) continue;
      let t = along;
      if (open) {
        // Numbers are drawn on a plane facing the camera. Wherever ink shows, the number is what gets hit.
        const grow = this.digits * Math.min(1, Math.max(LEAST, -(px * e[8]! + py * e[9]! + pz * e[10]!) * this.readable));
        const size = Math.max(this.sn[k]!, 0.3) * grow, room = 0.02, plate = this.em[k]! > 0.5 ? PLATE * grow : 0;
        t = -(px * e[8]! + py * e[9]! + pz * e[10]!) / -(d.x * e[8]! + d.y * e[9]! + d.z * e[10]!);
        const hx = d.x * t - px, hy = d.y * t - py, hz = d.z * t - pz;
        const wide = Math.max(plate, (this.game.values[cell]! > 9 ? 1.6 : 1) * DIGIT_W * size * 0.5 + room);
        if (Math.abs(hx * e[0]! + hy * e[1]! + hz * e[2]!) > wide || Math.abs(hx * e[4]! + hy * e[5]! + hz * e[6]!) > Math.max(plate, DIGIT_H * size * 0.5 + room)) continue;
        // Cut corners let ink show past a cube's edge. In a close call the number wins: clicking one by mistake costs nothing.
        t -= 0.2 + LIFT * Math.max(0, this.em[k]! * 2 - 1);
        if (t < ink && this.reachable(cell)) { ink = t; number = cell; }
      } else {
        if (px * px + py * py + pz * pz - along * along > 0.75) continue;
        // Nobody points at a cube that has all but dissolved.
        if (!this.held(k) && this.near(-(px * e[8]! + py * e[9]! + pz * e[10]!)) < 0.5) continue;
        const x1 = (px - half) / d.x, x2 = (px + half) / d.x, y1 = (py - half) / d.y, y2 = (py + half) / d.y, z1 = (pz - half) / d.z, z2 = (pz + half) / d.z;
        t = Math.max(Math.min(x1, x2), Math.min(y1, y2), Math.min(z1, z2));
        // The same cube without the padding that closes the seams.
        const slim = CUBE / 2 - 0.05, reach = (o: number, d: number) => [(o - slim) / d, (o + slim) / d] as const;
        const [a1, a2] = reach(px, d.x), [b1, b2] = reach(py, d.y), [c1, c2] = reach(pz, d.z);
        const enter = Math.max(Math.min(a1, a2), Math.min(b1, b2), Math.min(c1, c2));
        if (enter < solid && enter <= Math.min(Math.max(a1, a2), Math.max(b1, b2), Math.max(c1, c2)) && !this.cut?.has(cell) && this.reachable(cell)) solid = enter;
        if (t > Math.min(Math.max(x1, x2), Math.max(y1, y2), Math.max(z1, z2)) || t < 0) continue;
      }
      if (t < near && !this.cut?.has(cell) && this.reachable(cell)) { near = t; best = cell; }
    }
    // Ink that shows past the edge of a cube is still ink.
    return number >= 0 && ink < solid ? number : best;
  }

  /** Where a cell's centre is on screen, in CSS pixels. */
  project(cell: number): { x: number; y: number } {
    const p = this.place(this.slot[cell]!, new Vector3()).project(this.rig.camera);
    return { x: ((p.x + 1) / 2) * this.size.w, y: ((1 - p.y) / 2) * this.size.h };
  }

  /** The cell one step from another in a screen direction, for keyboard play. */
  step(from: number, sx: number, sy: number, deep: number): number {
    const g = this.game!;
    const e = this.rig.camera.matrixWorld.elements;
    const dir = this.v.set(0, 0, 0);
    const row = sx ? 0 : sy ? 4 : 8;
    const sign = sx || sy || -deep;
    dir.set(e[row]! * sign, e[row + 1]! * sign, e[row + 2]! * sign);
    if (from < 0 || !this.reachable(from)) {
      // Start on the cube nearest to the viewer.
      let best = -1, near = Infinity;
      for (const c of this.cells) {
        if (!this.reachable(c)) continue;
        const d = this.place(this.slot[c]!, new Vector3()).distanceTo(this.rig.camera.position);
        if (d < near) { near = d; best = c; }
      }
      return best;
    }
    const a = this.place(this.slot[from]!, new Vector3());
    let best = from, score = Infinity;
    for (const c of this.cells) {
      if (c === from || !this.reachable(c) || !g.topo.present[c]) continue;
      const b = this.place(this.slot[c]!, new Vector3()).sub(a);
      const along = b.dot(dir);
      if (along < 0.35) continue;
      const side = Math.sqrt(Math.max(0, b.lengthSq() - along * along));
      const s = along + side * 2.6;
      if (s < score) { score = s; best = c; }
    }
    return best;
  }

  // ---------------------------------------------------------------- frame

  get busy() {
    return this.awake > 0 || this.pending.length > 0 || !!this.blast || !this.rig.settled || this.reticle.busy || this.particles.busy(this.time);
  }

  /** Call every animation frame. Drops to a trickle when nothing moves. */
  tick(nowMs: number) {
    const dtRaw = (nowMs - this.lastNow) / 1000;
    this.lastNow = nowMs;
    if (!this.game) return;
    const active = this.busy;
    if (!active && nowMs - this.lastDraw < (this.reducedMotion ? 1000 : 31)) return;
    const t0 = performance.now();
    const dt = Math.min(active ? dtRaw : (nowMs - this.lastDraw) / 1000, 0.05);
    this.lastDraw = nowMs;
    this.time += dt;
    this.advance(dt);
    this.draw(dt);
    if (this.stats) { this.stats.cpu.push(performance.now() - t0); this.stats.frame.push(dtRaw * 1000); }
    if (active) this.adapt(dtRaw * 1000);
  }

  /** Trade resolution for frame rate, but only after sustained trouble. */
  private adapt(ms: number) {
    if (ms > 250) return;
    // Two slow frames in a row, so a single hiccup is never blamed on the GPU.
    const steady = Math.min(ms, this.lastInterval);
    this.lastInterval = ms;
    if (steady > 21) this.slow++;
    else { this.slow = Math.max(0, this.slow - 0.5); this.quick++; }
    if (this.slow > 24 && this.scale > 0.5) {
      this.scale = Math.max(0.5, this.scale * 0.82);
      this.slow = this.quick = 0;
      this.applySize();
    } else if (this.quick > 1800 && this.scale < 1) {
      this.scale = Math.min(1, this.scale * 1.1);
      this.quick = 0;
      this.applySize();
    }
  }

  private advance(dt: number) {
    while (this.pending.length && this.pending[0]!.at <= this.time) this.pending.shift()!.run();
    if (this.blast) {
      this.blast.step(dt);
      if (this.blast.done) { this.blast = null; this.wake(); }
    }
    const before = this.pitch;
    this.pitch += (this.pitchGoal - this.pitch) * (1 - Math.exp(-11 * dt));
    if (Math.abs(this.pitchGoal - this.pitch) < 5e-4) this.pitch = this.pitchGoal;
    if (this.pitch !== before) this.wake();
    this.win += ((this.ended === 'won' ? 1 : 0) - this.win) * (1 - Math.exp(-1.4 * dt));
    this.flash *= Math.exp(-9 * dt);
    for (const p of this.pulses) p.age += dt;
    this.pulses = this.pulses.filter((p) => p.age < 1.4);
    if (this.awake || this.blast || this.ended === 'won' || this.hintCells.size) this.springs(dt);
    this.rig.update(dt, this.time);
    if (!this.rig.settled && (this.byKey || this.hintBecause.size)) {
      const now = this.clearing(), was = this.cut;
      if (now?.size !== was?.size || (now && [...now].some((c) => !was!.has(c)))) { this.cut = now; this.retarget(); }
    }
  }

  private springs(dt: number) {
    const steps = dt > 0.018 ? 2 : 1, h = dt / steps;
    let moving = 0;
    const spring = (x: Float32Array, v: Float32Array, k: number, goal: number, stiff: number, damp: number) => {
      for (let s = 0; s < steps; s++) {
        v[k] = (v[k]! + (goal - x[k]!) * stiff * h) / (1 + damp * h);
        x[k]! += v[k]! * h;
      }
      const m = Math.abs(goal - x[k]!) + Math.abs(v[k]!) * 0.05;
      if (m < 0.002) { x[k] = goal; v[k] = 0; } else moving = 1;
      if (x[k]! < 0) { x[k] = 0; v[k] = Math.max(0, v[k]!); }
    };
    const blend = 1 - Math.exp(-18 * dt);
    const pulse = 0.92 + 0.08 * Math.sin(this.time * 5);
    const crisp = this.reducedMotion;
    for (let k = 0; k < this.n; k++) {
      const waiting = this.hold[k]! > this.time;
      if (waiting) moving = 1;
      const cg = waiting ? 0 : this.scT[k]!;
      if (crisp) { this.sc[k] = cg; this.sn[k] = this.snT[k]!; this.sm[k] = this.smT[k]!; }
      else {
        spring(this.sc, this.scV, k, cg, cg === 0 ? 620 : 360, cg === 0 ? 40 : 24);
        spring(this.sn, this.snV, k, waiting ? 0 : this.snT[k]!, 300, 23);
        spring(this.sm, this.smV, k, this.smT[k]!, 280, 18);
      }
      const hinting = this.tone[k] && this.hintCells.size ? pulse : 1;
      const de = this.emT[k]! - this.em[k]!;
      if (Math.abs(de) > 0.004) { this.em[k]! += crisp ? de : de * blend; moving = 1; } else this.em[k] = this.emT[k]!;
      const dg = this.glT[k]! * hinting - this.gl[k]!, df = this.flT[k]! - this.fl[k]!;
      this.gl[k]! += dg * blend; this.fl[k]! += df * blend;
      const dw = (this.done[k] && this.gl[k]! < 0.1 ? 1 : 0) - this.faint[k]!;
      if (Math.abs(dw) > 0.004) { this.faint[k]! += crisp ? dw : dw * (1 - Math.exp(-7 * dt)); moving = 1; } else this.faint[k]! += dw;
      // A pulsing hint is ambience: it does not hold the renderer at full rate.
      if (Math.abs(dg) > (hinting !== 1 ? 0.35 : 0.004) || Math.abs(df) > 0.004) moving = 1;
      if (this.flip[k]! > 0) { this.flip[k] = Math.max(0, this.flip[k]! - dt * 12); moving = 1; }
      if (this.rise[k]! > 0) { this.rise[k]! += dt; if (this.rise[k]! > 1.2) this.rise[k] = 0; moving = 1; }
      if (this.photo[k]! > 0 && this.photo[k]! < 1) { this.photo[k] = crisp ? 1 : Math.min(1, this.photo[k]! + dt * 1.5); moving = 1; }
      for (let a = k * 3; a < k * 3 + 3; a++) {
        if (!this.off[a] && !this.offV[a]) continue;
        for (let s = 0; s < steps; s++) {
          this.offV[a] = (this.offV[a]! - this.off[a]! * 260 * h) / (1 + 13 * h);
          this.off[a]! += this.offV[a]! * h;
        }
        if (Math.abs(this.off[a]!) + Math.abs(this.offV[a]!) * 0.05 < 4e-4) this.off[a] = this.offV[a] = 0;
        else moving = 1;
      }
    }
    this.awake = moving;
    this.upload();
  }

  /** Numbers as they were last computed, before they are laid out for the camera. */
  private soup = new Float32Array(0);
  private soupSlot = new Int32Array(0);
  private depths = new Float32Array(0);
  private order: number[] = [];
  private soupCount = 0;
  private readonly seenFrom = new Matrix4();
  private stale = true;
  /** How much each number stands out, now and where it is heading. */
  private em = new Float32Array(0);
  private emT = new Float32Array(0);
  /** Digits are a touch larger on phones. */
  private digits = 1;
  /** Seen from afar a digit takes the room it needs to be read; closer up it stays small, and leaves the view to the rest. */
  private get readable() { return (2 * Math.tan((this.rig.camera.fov * Math.PI) / 360) * 14) / (this.size.h * SIZE * this.digits * INK); }

  /** Every cube as last computed: place and size, turn, look, how solid it is at least, and how solid at most. */
  private bricks = new Float32Array(0);
  private brickCount = 0;
  private through: { k: number; far: number; solid: number }[] = [];
  /** Cubes dissolve as the view moves up to them, so that zooming in leads into the block. 0 gone, 1 as solid as it gets. */
  private near(depth: number) { return smooth((depth / this.rig.closest - VEIL) * STEEP); }
  /** Hints and the keyboard cursor stay in sight wherever they are. */
  private held(k: number) { return this.tone[k] !== 0 || (this.byKey && this.cells[k] === this.hovered); }
  /** Solid cubes go one way; see-through ones another, far to near. */
  private layCubes() {
    const c = this.rig.camera.matrixWorld.elements, br = this.bricks;
    const arrays = (m: Mesh) => ['iPos', 'iRot', 'iLook'].map((n) => m.geometry.getAttribute(n) as InstancedBufferAttribute);
    const solids = arrays(this.cubes), glass = arrays(this.glass), flags = this.flags.map((f) => arrays(f.color)), nf = [0, 0];
    const put = (to: InstancedBufferAttribute[], at: number, k: number, solid: number) => {
      to.forEach((a, j) => { const f = a.array as Float32Array; for (let i = 0; i < 4; i++) f[at * 4 + i] = br[k * BRICK + j * 4 + i]!; });
      (to[2]!.array as Float32Array)[at * 4 + 3] = Math.min(0.99, br[k * BRICK + 11]!) + Math.round(solid * 255);
    };
    let ns = 0;
    this.through.length = 0;
    for (let k = 0; k < this.brickCount; k++) {
      const o = k * BRICK;
      const depth = (c[12]! - br[o]!) * c[8]! + (c[13]! - br[o + 1]!) * c[9]! + (c[14]! - br[o + 2]!) * c[10]!;
      if (depth < -1) continue;
      // The last trace of a cube goes just before the view passes through it.
      const solid = Math.max(br[o + 12]!, 0.03 * smooth((depth - 1.2) / 1.2) + 0.97 * this.near(depth));
      const own = br[o + 13]!, coat = own < (FLAG_SOLID + FLAG_FAINT) / 2 ? 1 : 0;
      if (solid > 0.99 && own < 0.99) put(flags[coat]!, nf[coat]!++, k, own);
      else if (solid > 0.99) put(solids, ns++, k, 1);
      else if (solid * own > 0.004) this.through.push({ k, far: depth, solid: solid * own });
    }
    this.through.sort((a, b) => b.far - a.far).forEach(({ k, solid }, at) => put(glass, at, k, solid));
    for (const [mesh, to, count] of [[this.cubes, solids, ns], [this.glass, glass, this.through.length], ...this.flags.map((f, j) => [f.color, flags[j]!, nf[j]!] as const)] as const) {
      mesh.geometry.instanceCount = count;
      mesh.visible = count > 0;
      for (const a of to) { a.clearUpdateRanges(); a.addUpdateRange(0, count * 4); a.needsUpdate = true; }
    }
    for (const f of this.flags) f.depth.visible = f.color.visible;
  }

  /** Numbers blend, so they are drawn far to near, like real things. The ones in question go on top. Skipped while nothing moves. */
  private layOut() {
    const cam = this.rig.camera.matrixWorld, n = this.soupCount, s = this.soup;
    if (!this.stale && this.seenFrom.equals(cam)) return;
    this.seenFrom.copy(cam);
    this.stale = false;
    this.layCubes();
    const c = cam.elements;
    if (this.order.length !== n) this.order = Array.from({ length: n }, (_, k) => k);
    for (let k = 0; k < n; k++) {
      const cell = this.cells[this.soupSlot[k]!]!, first = cell === this.focused || cell === this.asked || this.hintBecause.has(cell);
      this.depths[k] = first ? 1e6 : s[k * 8]! * c[8]! + s[k * 8 + 1]! * c[9]! + s[k * 8 + 2]! * c[10]!;
    }
    this.order.sort((a, b) => this.depths[a]! - this.depths[b]!);
    const pos = this.numbers.geometry.getAttribute('iPos') as InstancedBufferAttribute, look = this.numbers.geometry.getAttribute('iLook') as InstancedBufferAttribute;
    const p = pos.array as Float32Array, l = look.array as Float32Array;
    for (let k = 0; k < n; k++) {
      const from = this.order[k]! * 8, to = k * 4;
      for (let a = 0; a < 4; a++) { p[to + a] = s[from + a]!; l[to + a] = s[from + 4 + a]!; }
    }
    for (const a of [pos, look]) { a.clearUpdateRanges(); a.addUpdateRange(0, n * 4); a.needsUpdate = true; }
  }

  private readonly blastAt = { map: new Int32Array(0) };

  private upload() {
    const g = this.game!, { dims } = g.topo;
    const W = dims[0] + 2, H = dims[1] + 2;
    const occ = this.occ!.image.data as Uint8Array;
    const br = this.bricks, whole = !!this.blast || this.ended === 'won';
    const soup = this.soup;
    const mp = this.mines.geometry.getAttribute('iPos').array as Float32Array, mr = this.mines.geometry.getAttribute('iRot').array as Float32Array, ml = this.mines.geometry.getAttribute('iLook').array as Float32Array;
    const b = this.blast;
    let map: Int32Array | null = null;
    if (b) {
      if (this.blastAt.map.length !== this.n) this.blastAt.map = new Int32Array(this.n);
      map = this.blastAt.map.fill(-1);
      for (let j = 0; j < b.ids.length; j++) map[b.ids[j]!] = j;
    }
    // While cubes fly, they no longer shade the cells they left.
    const occScale = b ? Math.max(0, (b.age - Blast.FLIGHT) / (Blast.TOTAL - Blast.FLIGHT)) : 1;
    let nc = 0, nn = 0, nm = 0;
    for (let k = 0; k < this.n; k++) {
      const G = k * 3;
      let x = this.grid[G]! * this.pitch + this.off[G]!, y = this.grid[G + 1]! * this.pitch + this.off[G + 1]!, z = this.grid[G + 2]! * this.pitch + this.off[G + 2]!;
      let qx = 0, qy = 0, qz = 0, qw = 1;
      const j = map ? map[k]! : -1;
      if (b && j >= 0) {
        x = b.pos[j * 3]!; y = b.pos[j * 3 + 1]!; z = b.pos[j * 3 + 2]!;
        qx = b.rot[j * 4]!; qy = b.rot[j * 4 + 1]!; qz = b.rot[j * 4 + 2]!; qw = b.rot[j * 4 + 3]!;
      }
      const s = this.sc[k]!;
      const gx = this.grid[G]! + (dims[0] - 1) / 2, gy = this.grid[G + 1]! + (dims[1] - 1) / 2, gz = this.grid[G + 2]! + (dims[2] - 1) / 2;
      occ[gx + 1 + W * (gy + 1 + H * (gz + 1))] = Math.min(255, s * s * 255 * occScale);
      if (s > 0.01) {
        const o = nc++ * BRICK;
        br[o] = x; br[o + 1] = y; br[o + 2] = z; br[o + 3] = s;
        br[o + 4] = qx; br[o + 5] = qy; br[o + 6] = qz; br[o + 7] = qw;
        br[o + 8] = this.fl[k]!; br[o + 9] = this.gl[k]!; br[o + 10] = this.tone[k]!; br[o + 11] = this.seed[k]!;
        br[o + 13] = whole || this.tone[k] ? 1 : 1 - this.fl[k]! * (1 - FLAG_SOLID - (FLAG_FAINT - FLAG_SOLID) * this.faint[k]!);
        br[o + 12] = whole ? 1 : this.held(k) ? Math.min(1, this.gl[k]!) * 0.7 : 0;
      }
      const t = this.sn[k]!;
      if (t > 0.01 && this.value[k]) {
        this.soupSlot[nn] = k;
        const o = nn++ * 8;
        soup[o] = x; soup[o + 1] = y; soup[o + 2] = z; soup[o + 3] = t;
        soup[o + 4] = this.value[k]!; soup[o + 5] = this.em[k]!; soup[o + 6] = this.flip[k]!; soup[o + 7] = 0;
      }
      const rising = this.rise[k]!;
      const m = rising ? 1 - Math.min(1, rising / 1.2) ** 3 : this.sm[k]!;
      if (m > 0.01) {
        if (this.shown[k] === COOL || rising) {
          // Every one of them turns to face the player.
          const c = nc++ * BRICK, a = (this.rig.yaw + Math.sin(this.time * 1.9 + this.seed[k]! * 20) * 0.3) / 2;
          const hop = this.ended === 'won' && !this.reducedMotion ? Math.abs(Math.sin(this.time * 2.6 + this.seed[k]! * 20)) * 0.16 : 0;
          let size = m * 0.86;
          if (this.photo[k]! > 0) {
            // Then they line up for a group photo, facing the camera wherever it goes.
            const t = this.photo[k]!, w = t * t * (3 - 2 * t), { u, v, gap } = this.line[k]!;
            const cy = Math.cos(this.rig.yaw), sy = Math.sin(this.rig.yaw), arc = Math.sin(t * Math.PI) * 0.5;
            x += (u * cy - x) * w; y += (v - y) * w + arc; z += (-u * sy - z) * w;
            size *= 1 + (gap - 1) * w;
          }
          br[c] = x; br[c + 1] = y + hop + rising * rising * 3.4; br[c + 2] = z; br[c + 3] = size;
          br[c + 4] = 0; br[c + 5] = Math.sin(a); br[c + 6] = 0; br[c + 7] = Math.cos(a);
          br[c + 8] = 0; br[c + 9] = 0; br[c + 10] = 3; br[c + 11] = this.seed[k]!;
          br[c + 12] = br[c + 13] = 1;
          continue;
        }
        const o = nm++ * 4;
        mp[o] = x; mp[o + 1] = y; mp[o + 2] = z; mp[o + 3] = m;
        mr[o] = qx; mr[o + 1] = qy; mr[o + 2] = qz; mr[o + 3] = qw;
        ml[o] = 0; ml[o + 1] = this.heat[k]!; ml[o + 2] = 0; ml[o + 3] = this.seed[k]!;
      }
    }
    this.brickCount = nc;
    for (const [mesh, count] of [[this.numbers, nn], [this.mines, nm]] as const) {
      mesh.geometry.instanceCount = count;
      mesh.visible = count > 0;
      if (mesh === this.numbers) continue;
      for (const name of ['iPos', 'iRot', 'iLook']) {
        const a = mesh.geometry.getAttribute(name) as InstancedBufferAttribute | undefined;
        if (!a) continue;
        a.clearUpdateRanges();
        a.addUpdateRange(0, count * 4);
        a.needsUpdate = true;
      }
    }
    this.occ!.needsUpdate = true;
    this.soupCount = nn;
    this.stale = true;
  }

  private draw(dt: number) {
    const cam = this.rig.camera, u = this.u;
    u.uTime!.value = this.time;
    u.uPitch!.value = this.pitch;
    u.uAoPower!.value = 1 / (1 + (this.pitch - 1) * 1.6);
    u.uWin!.value = this.win;
    u.uFlash!.value = this.flash * 0.6;
    // Sun from above, always a little behind the viewer's left shoulder so no side is ever lost in the dark.
    const e = cam.matrixWorld.elements;
    (u.uLight!.value as Vector3).set(-e[0]! * 0.5 + e[8]! * 0.62, 0.95 + e[9]! * 0.3, -e[2]! * 0.5 + e[10]! * 0.62).normalize();
    const f = STEEP / this.rig.closest;
    (u.uVeil!.value as Vector4).set(-e[8]! * f, -e[9]! * f, -e[10]! * f, (e[8]! * e[12]! + e[9]! * e[13]! + e[10]! * e[14]!) * f - VEIL * STEEP);
    const d = this.rig.distance, r = Math.hypot(...this.game!.topo.dims) * 0.5 * this.pitch;
    (u.uFogRange!.value as Vector2).set(d - r * 0.45, d + r * 1.15);
    (u.uInvProj!.value as Matrix4).copy(cam.projectionMatrixInverse);
    (u.uCamWorld!.value as Matrix4).copy(cam.matrixWorld);
    this.particles.setPointScale((this.size.h * this.renderer.getPixelRatio()) / (2 * Math.tan((cam.fov * Math.PI) / 360)));
    for (let i = 0; i < 3; i++) {
      const p = this.pulses[i];
      if (p) (u.uPulse!.value as Vector4[])[i]!.set(p.c.x, p.c.y, p.c.z, p.age * p.speed);
      (u.uPulseFade!.value as number[])[i] = p ? (1 - p.age / 1.4) ** 2 : 0;
    }
    const digit = u.uDigit!.value as Vector2;
    digit.y = this.readable;
    this.layOut();
    this.trace(dt);
    this.particles.flush();
    this.renderer.render(this.scene, cam);
  }

  /** Board and camera at rest. Stray smoke does not count. */
  get idle() { return !this.awake && !this.pending.length && !this.blast && this.rig.settled; }
  get themeId() { return this.theme.id; }
}

/** A contact mine: a ball with blunt horns. */
function mineGeometry(): BufferGeometry {
  const parts: BufferGeometry[] = [];
  const add = (g: BufferGeometry) => {
    const f = g.index ? g.toNonIndexed() : g;
    f.deleteAttribute('uv');
    parts.push(f);
  };
  const ball = new IcosahedronGeometry(0.29, 5);
  ball.setAttribute('normal', new Float32BufferAttribute(Array.from(ball.getAttribute('position').array, (v) => v / 0.29), 3));
  add(ball);
  const y = new Vector3(0, 1, 0), q = new Quaternion(), dir = new Vector3();
  const dirs: [number, number, number][] = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
  for (const a of [-1, 1]) for (const b of [-1, 1]) for (const c of [-1, 1]) dirs.push([a, b, c]);
  for (const d of dirs) {
    q.setFromUnitVectors(y, dir.set(...d).normalize());
    const horn = new CylinderGeometry(0.034, 0.05, 0.13, 10, 1, true).translate(0, 0.335, 0).applyQuaternion(q);
    const tip = new SphereGeometry(0.036, 10, 6).translate(0, 0.4, 0).applyQuaternion(q);
    add(horn); add(tip);
  }
  return mergeGeometries(parts)!;
}
