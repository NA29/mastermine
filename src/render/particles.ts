import {
  BufferAttribute, BufferGeometry, Color, DynamicDrawUsage, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, Points,
  ShaderMaterial, type IUniform,
} from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { bubbleFrag, bubbleVert, shardFrag, shardVert } from './shaders';

type Uniforms = Record<string, IUniform>;

/** A ring buffer of attributes. Writing past the end reuses the oldest particle. */
class Ring {
  private at = 0;
  private lo = Infinity;
  private hi = -1;
  busyUntil = 0;
  constructor(readonly count: number, readonly attrs: BufferAttribute[]) {
    for (const a of attrs) a.setUsage(DynamicDrawUsage);
  }
  write(values: number[][], until: number) {
    const i = this.at;
    this.at = (i + 1) % this.count;
    this.attrs.forEach((a, k) => (a.array as Float32Array).set(values[k]!, i * a.itemSize));
    this.lo = Math.min(this.lo, i);
    this.hi = Math.max(this.hi, i);
    this.busyUntil = Math.max(this.busyUntil, until);
  }
  flush() {
    if (this.hi < 0) return;
    for (const a of this.attrs) {
      a.clearUpdateRanges();
      a.addUpdateRange(this.lo * a.itemSize, (this.hi - this.lo + 1) * a.itemSize);
      a.needsUpdate = true;
    }
    this.lo = Infinity;
    this.hi = -1;
  }
}

export class Particles {
  readonly shards: Mesh;
  readonly bubbles: Points;
  private readonly shardRing: Ring;
  private readonly bubbleRing: Ring;
  readonly bubbleColor = new Color();
  private readonly scale = { value: 1 };

  constructor(shared: Uniforms) {
    const box = new RoundedBoxGeometry(1, 1, 1, 1, 0.16);
    const g = new InstancedBufferGeometry();
    g.index = box.index;
    g.setAttribute('position', box.getAttribute('position'));
    g.setAttribute('normal', box.getAttribute('normal'));
    const S = 2600;
    const s = [4, 4, 4].map((n) => new InstancedBufferAttribute(new Float32Array(S * n), n));
    (s[0]!.array as Float32Array).fill(-1e3);
    g.setAttribute('iStart', s[0]!); g.setAttribute('iVel', s[1]!); g.setAttribute('iTint', s[2]!);
    g.instanceCount = S;
    this.shardRing = new Ring(S, s);
    this.shards = new Mesh(g, new ShaderMaterial({ vertexShader: shardVert, fragmentShader: shardFrag, uniforms: shared }));
    this.shards.frustumCulled = false;

    const B = 2600;
    const p = new BufferGeometry();
    const b = [new BufferAttribute(new Float32Array(B * 4), 4), new BufferAttribute(new Float32Array(B * 4), 4), new BufferAttribute(new Float32Array(B), 1)];
    (b[0]!.array as Float32Array).fill(-1e3);
    p.setAttribute('position', new BufferAttribute(new Float32Array(B * 3), 3));
    p.setAttribute('iStart', b[0]!); p.setAttribute('iVel', b[1]!); p.setAttribute('iLife', b[2]!);
    this.bubbleRing = new Ring(B, b);
    this.bubbles = new Points(p, new ShaderMaterial({
      vertexShader: bubbleVert, fragmentShader: bubbleFrag, transparent: true, depthWrite: false,
      uniforms: { ...shared, uColor: { value: this.bubbleColor }, uScale: this.scale },
    }));
    this.bubbles.frustumCulled = false;
    this.bubbles.renderOrder = 5;
  }

  setPointScale(v: number) { this.scale.value = v; }
  busy(now: number) { return now < Math.max(this.shardRing.busyUntil, this.bubbleRing.busyUntil); }

  burst(x: number, y: number, z: number, now: number, color: Color, o: { shards: number; bubbles: number; power: number; size?: number }) {
    const r = () => Math.random() - 0.5;
    for (let k = 0; k < o.shards; k++) {
      const dx = r(), dy = r(), dz = r(), l = Math.hypot(dx, dy, dz) || 1, p = o.power * (0.5 + Math.random());
      const life = 0.5 + Math.random() * 0.5;
      const t = 0.85 + Math.random() * 0.3;
      this.shardRing.write([
        [x + dx * 0.6, y + dy * 0.6, z + dz * 0.6, now],
        [(dx / l) * p, (dy / l) * p + 0.4, (dz / l) * p, (o.size ?? 0.17) * (0.55 + Math.random() * 0.8)],
        [color.r * t, color.g * t, color.b * t, life],
      ], now + life);
    }
    for (let k = 0; k < o.bubbles; k++) {
      const life = 0.9 + Math.random() * 1.5;
      this.bubbleRing.write([
        [x + r() * 0.7, y + r() * 0.7, z + r() * 0.7, now + Math.random() * 0.1],
        [r() * o.power * 1.5, r() * o.power, r() * o.power * 1.5, 0.05 + Math.random() ** 3 * 0.17],
        [life],
      ], now + life + 0.1);
    }
  }

  flush() { this.shardRing.flush(); this.bubbleRing.flush(); }
}
