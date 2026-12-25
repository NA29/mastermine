/**
 * The shock wave after a mine goes off. A small rigid-body simulation: impulses, spin, water drag and
 * sphere collisions through a hash grid, followed by springs that pull every cube back home.
 */
export class Blast {
  readonly pos: Float32Array;
  readonly rot: Float32Array;
  private readonly vel: Float32Array;
  private readonly spin: Float32Array;
  private readonly head: Int32Array;
  private readonly next: Int32Array;
  age = 0;
  done = false;
  /** Seconds of free flight before the pull home begins. */
  static readonly FLIGHT = 1.15;
  static readonly TOTAL = 3.1;

  constructor(readonly ids: Int32Array, private readonly home: Float32Array, center: ArrayLike<number>, reach: number, rand: () => number) {
    const n = ids.length;
    this.pos = home.slice();
    this.rot = new Float32Array(n * 4);
    this.vel = new Float32Array(n * 3);
    this.spin = new Float32Array(n * 3);
    this.head = new Int32Array(4096);
    this.next = new Int32Array(n);
    for (let k = 0; k < n; k++) {
      this.rot[k * 4 + 3] = 1;
      const dx = home[k * 3]! - center[0]!, dy = home[k * 3 + 1]! - center[1]!, dz = home[k * 3 + 2]! - center[2]!;
      const d = Math.hypot(dx, dy, dz) || 0.5;
      const power = (15 / (0.7 + d * 0.5)) * Math.exp(-d / (reach * 1.6)) * (0.75 + rand() * 0.5);
      for (let a = 0; a < 3; a++) {
        this.vel[k * 3 + a] = ([dx, dy, dz][a]! / d + (rand() - 0.5) * 0.35) * power;
        this.spin[k * 3 + a] = (rand() - 0.5) * power * 1.3;
      }
    }
  }

  step(dt: number) {
    // Fixed steps keep the collisions stable whatever the refresh rate.
    let left = Math.min(dt, 0.05);
    while (left > 1e-5 && !this.done) {
      const h = Math.min(left, 1 / 90);
      this.tick(h);
      left -= h;
    }
  }

  private tick(h: number) {
    const { pos, vel, spin, rot, home } = this;
    const n = this.ids.length;
    this.age += h;
    const pull = Math.max(0, (this.age - Blast.FLIGHT) / (Blast.TOTAL - Blast.FLIGHT));
    const drag = Math.exp(-(pull ? 2 + pull * 16 : 1.25) * h);
    const k = pull ? 14 + 260 * pull * pull : 0;
    for (let i = 0; i < n; i++) {
      for (let a = i * 3; a < i * 3 + 3; a++) {
        vel[a] = (vel[a]! + (home[a]! - pos[a]!) * k * h) * drag;
        pos[a]! += vel[a]! * h;
        spin[a]! *= drag;
      }
      const q = i * 4, s = i * 3;
      const wx = spin[s]!, wy = spin[s + 1]!, wz = spin[s + 2]!;
      let x = rot[q]!, y = rot[q + 1]!, z = rot[q + 2]!, w = rot[q + 3]!;
      const e = h / 2;
      const nx = x + e * (wx * w + wy * z - wz * y), ny = y + e * (wy * w + wz * x - wx * z);
      const nz = z + e * (wz * w + wx * y - wy * x), nw = w - e * (wx * x + wy * y + wz * z);
      const back = 1 - Math.exp(-pull * 14 * h);
      const sign = nw < 0 ? -1 : 1;
      x = nx * sign * (1 - back); y = ny * sign * (1 - back); z = nz * sign * (1 - back);
      w = nw * sign + (1 - nw * sign) * back;
      const l = 1 / Math.hypot(x, y, z, w);
      rot[q] = x * l; rot[q + 1] = y * l; rot[q + 2] = z * l; rot[q + 3] = w * l;
    }
    if (!pull) this.collide();
    if (this.age >= Blast.TOTAL) {
      pos.set(home);
      for (let i = 0; i < n; i++) rot.set([0, 0, 0, 1], i * 4);
      this.done = true;
    }
  }

  private collide() {
    const { pos, vel, spin, head, next } = this;
    const n = this.ids.length;
    const R = 1.02;
    const key = (x: number, y: number, z: number) =>
      (Math.imul(x, 73856093) ^ Math.imul(y, 19349663) ^ Math.imul(z, 83492791)) & 4095;
    head.fill(-1);
    for (let i = 0; i < n; i++) {
      const c = key(Math.floor(pos[i * 3]! / R), Math.floor(pos[i * 3 + 1]! / R), Math.floor(pos[i * 3 + 2]! / R));
      next[i] = head[c]!;
      head[c] = i;
    }
    for (let i = 0; i < n; i++) {
      const cx = Math.floor(pos[i * 3]! / R), cy = Math.floor(pos[i * 3 + 1]! / R), cz = Math.floor(pos[i * 3 + 2]! / R);
      for (let ox = -1; ox <= 1; ox++)
        for (let oy = -1; oy <= 1; oy++)
          for (let oz = -1; oz <= 1; oz++)
            for (let j = head[key(cx + ox, cy + oy, cz + oz)]!; j >= 0; j = next[j]!) {
              if (j <= i) continue;
              const a = i * 3, b = j * 3;
              const dx = pos[b]! - pos[a]!, dy = pos[b + 1]! - pos[a + 1]!, dz = pos[b + 2]! - pos[a + 2]!;
              const d2 = dx * dx + dy * dy + dz * dz;
              if (d2 >= R * R || d2 < 1e-8) continue;
              const d = Math.sqrt(d2), ux = dx / d, uy = dy / d, uz = dz / d;
              const rel = (vel[b]! - vel[a]!) * ux + (vel[b + 1]! - vel[a + 1]!) * uy + (vel[b + 2]! - vel[a + 2]!) * uz;
              const push = (R - d) * 0.2;
              pos[a]! -= ux * push; pos[a + 1]! -= uy * push; pos[a + 2]! -= uz * push;
              pos[b]! += ux * push; pos[b + 1]! += uy * push; pos[b + 2]! += uz * push;
              if (rel >= 0) continue;
              const p = -rel * 0.8;
              vel[a]! -= ux * p; vel[a + 1]! -= uy * p; vel[a + 2]! -= uz * p;
              vel[b]! += ux * p; vel[b + 1]! += uy * p; vel[b + 2]! += uz * p;
              // Glancing hits trade a little spin.
              spin[a]! += uy * p * 0.7; spin[a + 1]! += uz * p * 0.7; spin[a + 2]! += ux * p * 0.7;
              spin[b]! -= uz * p * 0.7; spin[b + 1]! -= ux * p * 0.7; spin[b + 2]! -= uy * p * 0.7;
            }
    }
  }
}
