import {
  BoxGeometry, BufferAttribute, BufferGeometry, Color, DynamicDrawUsage, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, Points,
  ShaderMaterial, type IUniform,
} from 'three';
import { shardFrag, shardVert, smokeFrag, smokeVert } from './shaders';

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
  clear() {
    (this.attrs[0]!.array as Float32Array).fill(-1e3);
    this.lo = 0;
    this.hi = this.count - 1;
    this.busyUntil = 0;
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
  readonly smoke: Points;
  private readonly shardRing: Ring;
  private readonly smokeRing: Ring;
  readonly smokeColor = new Color();
  private readonly scale = { value: 1 };

  constructor(shared: Uniforms) {
    const box = new BoxGeometry(1, 1, 1);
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

    const B = 600;
    const p = new BufferGeometry();
    const b = [new BufferAttribute(new Float32Array(B * 4), 4), new BufferAttribute(new Float32Array(B * 4), 4), new BufferAttribute(new Float32Array(B), 1)];
    (b[0]!.array as Float32Array).fill(-1e3);
    p.setAttribute('position', new BufferAttribute(new Float32Array(B * 3), 3));
    p.setAttribute('iStart', b[0]!); p.setAttribute('iVel', b[1]!); p.setAttribute('iLife', b[2]!);
    this.smokeRing = new Ring(B, b);
    this.smoke = new Points(p, new ShaderMaterial({
      vertexShader: smokeVert, fragmentShader: smokeFrag, transparent: true, depthWrite: false,
      uniforms: { ...shared, uColor: { value: this.smokeColor }, uScale: this.scale },
    }));
    this.smoke.frustumCulled = false;
    this.smoke.renderOrder = 5;
  }

  setPointScale(v: number) { this.scale.value = v; }
  busy(now: number) { return now < Math.max(this.shardRing.busyUntil, this.smokeRing.busyUntil); }

  /** Reduced motion: nothing flies. */
  still = false;

  burst(x: number, y: number, z: number, now: number, color: Color, o: { shards: number; smoke: number; power: number; size?: number; puff?: number }) {
    if (this.still) return;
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
    for (let k = 0; k < o.smoke; k++) {
      const life = 0.5 + Math.random() * 0.6;
      this.smokeRing.write([
        [x + r() * 0.7, y + r() * 0.7, z + r() * 0.7, now + Math.random() * 0.12],
        [r() * o.power * 2.4, r() * o.power * 1.8, r() * o.power * 2.4, (o.puff ?? 0.6) * (0.45 + Math.random() * 0.9)],
        [life],
      ], now + life + 0.1);
    }
  }

  clear() { this.shardRing.clear(); this.smokeRing.clear(); }
  flush() { this.shardRing.flush(); this.smokeRing.flush(); }
}
