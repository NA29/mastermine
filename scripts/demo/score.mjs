/* The music and the noises, computed sample by sample. Takes what happens in the film, gives back 16 bit stereo at 48 kHz. */
import { AT, B, LONG } from './beats.js';

const R = 48000, LEN = Math.round(LONG * R), TAU = 2 * Math.PI;
const bus = () => [new Float32Array(LEN), new Float32Array(LEN)];
let seed = 3; const noise = () => { seed = (seed * 16807) % 2147483647; return (seed / 1073741823.5) - 1; };
const hz = (n) => 440 * 2 ** ((n - 69) / 12), mix = (a, b, k) => a + (b - a) * k, clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const PENTA = [0, 2, 4, 7, 9], tone = (k, root = 74) => root + PENTA[((k % 5) + 5) % 5] + 12 * Math.floor(k / 5);

const music = bus(), hits = bus(), drums = bus(), air = bus(); // air is what goes to the room
/** Add a voice: f(seconds since start, sample number) for `long` seconds. */
const play = (at, long, f, { to = music, gain = 1, pan = 0, wet = 0 } = {}) => {
  const s0 = Math.round(at * R), n = Math.round(long * R), l = gain * Math.cos(((pan + 1) * Math.PI) / 4) * 1.414, r = gain * Math.sin(((pan + 1) * Math.PI) / 4) * 1.414, tail = Math.min(n, 240);
  for (let i = 0; i < n; i++) { const p = s0 + i; if (p < 0) { f(i / R, i); continue; } if (p >= LEN) break; let v = f(i / R, i); if (i > n - tail) v *= (n - i) / tail; to[0][p] += v * l; to[1][p] += v * r; if (wet) { air[0][p] += v * l * wet; air[1][p] += v * r * wet; } }
};
/** A filter whose pitch can move (state variable, two poles). */
const filter = () => { let a = 0, b = 0; return (x, f, q = 0.7) => { const g = Math.tan((Math.PI * Math.min(f, 20000)) / R), k = 1 / q, h = (x - (k + g) * a - b) / (1 + g * (k + g)), bp = a + g * h, lp = b + g * bp; a = bp + g * h; b = lp + g * bp; return { lp, bp: bp * k, hp: h }; }; };
const env = (t, a, d) => (t < a ? t / a : Math.exp(-(t - a) / d));

// ---------------------------------------------------------------- instruments
const kick = (b, g = 1) => { let p = 0; play(b * B, 0.42, (t) => { p += (46 + 130 * Math.exp(-t / 0.022)) / R; return Math.tanh(Math.sin(TAU * p) * 1.6) * env(t, 0.001, 0.13) + noise() * 0.25 * Math.exp(-t / 0.002); }, { to: drums, gain: 0.62 * g }); };
const clap = (b, g = 1) => { const f = filter(), f2 = filter(); play(b * B, 0.3, (t) => { const e = Math.exp(-t / 0.006) + Math.exp(-Math.abs(t - 0.011) / 0.005) + (t > 0.021 ? 1.1 * Math.exp(-(t - 0.021) / 0.07) : 0); return f2(f(noise(), 1500, 0.8).bp, 700).hp * e; }, { to: drums, gain: 0.5 * g, wet: 0.25 }); };
const hat = (b, g = 1, d = 0.028, pan = 0.15) => { const f = filter(); play(b * B, d * 6, (t) => f(noise(), 8800, 0.8).hp * env(t, 0.0008, d), { to: drums, gain: 0.19 * g, pan }); };
const bass = (b, n, beats, g = 1) => { const f = filter(); let p = 0; const w = hz(n) / R, long = beats * B; play(b * B, long + 0.03, (t) => { p += w; const saw = 2 * (p % 1) - 1, sub = Math.sin(TAU * p); return (f(saw, 130 + 900 * Math.exp(-t / 0.07), 1.1).lp * 0.55 + sub * 0.75) * env(t, 0.004, 0.5) * clamp((long + 0.02 - t) / 0.02); }, { gain: 0.3 * g }); };
/** Wooden, like the sound a cube makes in the game. */
const pluck = (b, n, g = 1, pan = 0, wet = 0.35, d = 0.16, to = music) => { const w = TAU * hz(n); play(b * B, d * 6, (t) => (Math.sin(w * t + 1.1 * Math.exp(-t / 0.03) * Math.sin(w * 4 * t)) * Math.exp(-t / d) + 0.18 * Math.sin(w * 3.98 * t) * Math.exp(-t / 0.025)) * Math.min(1, t / 0.0015), { to, gain: 0.2 * g, pan, wet }); };
const bell = (b, n, g = 1, pan = 0, to = hits) => { const w = TAU * hz(n); play(b * B, 1.6, (t) => (Math.sin(w * t + 0.9 * Math.exp(-t / 0.18) * Math.sin(w * 3.5 * t)) * Math.exp(-t / 0.34) + 0.3 * Math.sin(w * 2 * t) * Math.exp(-t / 0.2)) * Math.min(1, t / 0.002), { to, gain: 0.2 * g, pan, wet: 0.6 }); };
const chord = (b, notes, beats, g = 1, { open = 2600, shut = 500, fall = 0.12, soft = 0.004 } = {}) => notes.forEach((n, k) => [-1, 0, 1].forEach((d) => { const f = filter(), w = (hz(n) * 2 ** ((d * 9) / 1200)) / R, long = beats * B; let p = (k * 0.37 + d * 0.21 + 1) % 1; play(b * B, long + 0.25, (t) => { p += w; return f(2 * (p % 1) - 1, shut + open * Math.exp(-t / fall), 0.8).lp * Math.min(1, t / soft) * (t > long ? Math.exp(-(t - long) / 0.06) : 1); }, { gain: (0.1 * g) / Math.sqrt(notes.length / 3), pan: d * 0.6, wet: 0.3 }); }));
const whoosh = (b, long, g = 1, from = 300, to = 3200, pan = 0, peak = 0.7) => { const f = filter(); play(b * B, long, (t) => { const k = t / long, e = k < peak ? (k / peak) ** 2 : (Math.max(0, 1 - k) / (1 - peak)) ** 1.5; return f(noise(), from * (to / from) ** k, 1.2).bp * e; }, { to: hits, gain: 0.34 * g, pan, wet: 0.2 }); };
const thud = (b, n, g = 1) => { let p = 0; const f = filter(), w = hz(n); play(b * B, 0.5, (t) => { p += (w * (1 + 1.1 * Math.exp(-t / 0.018))) / R; return Math.sin(TAU * p) * env(t, 0.001, 0.1) + f(noise(), 1900, 0.7).lp * 0.55 * Math.exp(-t / 0.014); }, { to: hits, gain: 0.55 * g, wet: 0.16 }); };
const tick = (b, g = 1, n = 96, pan = 0) => { const w = TAU * hz(n); play(b * B, 0.06, (t) => (Math.sin(w * t) * Math.exp(-t / 0.006) + noise() * 0.6 * Math.exp(-t / 0.0015)), { to: hits, gain: 0.26 * g, pan, wet: 0.12 }); };

export function score(events) {
  // ---------------------------------------------------------------- the tune: D, B minor, G, and home again
  // 1: the flat board, only a few wooden notes.
  [[0, 0], [0.75, 2], [1.5, 3], [2, 5], [2.75, 3], [3.5, 2]].forEach(([b, k], i) => pluck(b, tone(k, 62), 0.85, i % 2 ? 0.3 : -0.3, 0.5, 0.2));
  bass(0, 38, 1.5, 0.45); bass(2, 38, 1.5, 0.45);
  // 2: the layers stack up, one step higher each time.
  for (let k = 0; k < 8; k++) hat(4 + k * 0.5 + 0.25, 0.5 + k * 0.05);
  whoosh(6.2, 1.8 * B, 0.9, 400, 7000, 0, 0.96); [7, 7.25, 7.5, 7.75].forEach((b, k) => clap(b, 0.35 + 0.12 * k));
  // 3 to 6: everything.
  const ROOT = { 8: 38, 10: 38, 12: 35, 14: 31, 16: 38, 17: 37, 18: 35, 19: 31, 20: 28, 22: 33 };
  const CHORD = { 8: [62, 66, 69], 12: [59, 62, 66], 14: [59, 62, 67], 16: [62, 66, 69, 74], 17: [61, 64, 69, 73], 18: [59, 62, 66, 71], 19: [59, 62, 67, 71], 20: [59, 64, 67, 71], 22: [61, 64, 69, 73] };
  const rootAt = (b) => ROOT[Object.keys(ROOT).map(Number).filter((k) => k <= b + 1e-6).at(-1)], chordAt = (b) => CHORD[Object.keys(CHORD).map(Number).filter((k) => k <= b + 1e-6).at(-1)];
  for (let b = 8; b < 24; b++) {
    const thin = b >= 12 && b < 15.5; // leaves room while the numbers count
    if (b < 23) kick(b, thin ? 0.8 : 1);
    if (b % 2 === 1 && b < 22) clap(b, thin ? 0.6 : 1);
    hat(b + 0.5, 1, 0.05, -0.1); if (!thin) { hat(b + 0.25, 0.42); hat(b + 0.75, 0.5); }
    const r = rootAt(b); if (b < 23) { bass(b + 0.5, r, 0.24); bass(b + 0.75, r + (b % 4 === 3 ? 12 : 0), 0.22, 0.85); if (!thin) bass(b, r, 0.3, 0.6); }
    const c = chordAt(b); if (b < 23.5) [0, 0.25, 0.5, 0.75].forEach((s, k) => { const step = (b * 4 + k) % 8, n = [0, 1, 2, 1, 3, 2, 1, 2][step]; pluck(b + s, (c[n] ?? c[0] + 12) + 12, thin ? 0.42 : step % 3 === 0 ? 0.85 : 0.55, step % 2 ? 0.45 : -0.45, 0.4, 0.12); });
  }
  [8, 9.5, 11].forEach((b) => chord(b, CHORD[8], 0.4, 0.9)); chord(12, CHORD[12], 1.8, 0.5, { open: 900, shut: 350 }); chord(14, CHORD[14], 1.6, 0.5, { open: 900, shut: 350 });
  [16, 17, 18, 19].forEach((b) => { chord(b, CHORD[b], 0.42, 1.25, { open: 4200, fall: 0.1 }); chord(b + 0.75, CHORD[b], 0.18, 0.7); });
  [20, 20.75, 21.5].forEach((b) => chord(b, CHORD[20], 0.35, 0.95)); [22, 22.5, 23, 23.25, 23.5, 23.75].forEach((b, k) => chord(b, CHORD[22], 0.2, 0.7 + k * 0.08, { open: 2200 + 700 * k }));
  for (let k = 0; k < 12; k++) clap(22 + k * (k < 4 ? 0.25 : 0) + (k >= 4 ? 1 + (k - 4) * 0.125 : 0), 0.25 + 0.05 * k);
  whoosh(21.6, 2.4 * B, 1.3, 250, 9000, 0, 0.985);
  // 7: nothing but a heartbeat, until the click.
  [24, 24.3, 25, 25.3].forEach((b, k) => { let p = 0; play(b * B, 0.4, (t) => { p += (44 + 26 * Math.exp(-t / 0.03)) / R; return Math.sin(TAU * p) * env(t, 0.006, 0.09); }, { to: hits, gain: k % 2 ? 0.42 : 0.66 }); });
  play(24 * B, 1.9 * B, (t) => { const k = t / (1.9 * B); return (Math.sin(TAU * 587.3 * t) + Math.sin(TAU * 622.3 * t)) * 0.5 * k * k; }, { to: hits, gain: 0.05, wet: 0.8 });
  // 8: home.
  chord(AT.logo, [50, 57, 62, 66, 69, 76], 3.2, 1.35, { open: 2400, shut: 420, fall: 0.7, soft: 0.02 }); bass(AT.logo, 26, 3.4, 1.1); bass(AT.logo, 38, 3, 0.7); kick(AT.logo, 1); hat(AT.logo, 1.6, 0.3);
  [[0, 0], [0.25, 2], [0.5, 3], [0.75, 5]].forEach(([b, k], i) => bell(AT.logo + b, tone(k), 0.6, i % 2 ? 0.35 : -0.35));

  // ---------------------------------------------------------------- the noises, on what happens
  for (const { t, kind, v, pan } of events) {
    const b = t / B;
    if (kind === 'click') { tick(b, 1.2, 91); thud(b, 57, 0.35); }
    else if (kind === 'flag') { if (v === 2) { bell(b, 86, 1.2); thud(b, 50, 0.7); tick(b, 1.2); } else { tick(b, 1, 93); pluck(b, 81, 0.9, 0, 0.3, 0.09, hits); pluck(b + 0.11, 86, 0.9, 0, 0.3, 0.11, hits); } }
    else if (kind === 'pop') pluck(b, tone(v % 9, 74), Math.max(0.3, 0.75 - v * 0.035), pan || ((v * 0.37) % 1) * 1.2 - 0.6, 0.3, 0.05, hits);
    else if (kind === 'lift') whoosh(b, 0.42, 0.42, 350, 1500, v % 2 ? 0.4 : -0.4, 0.6);
    else if (kind === 'thud') { thud(b, 45 + PENTA[v % 5], 0.95); pluck(b, tone(v, 62), 0.95, 0, 0.4, 0.18, hits); }
    else if (kind === 'count') { bell(b, [78, 81, 86][v], 1.25); thud(b, 50, 0.6); tick(b, 0.8); }
    else if (kind === 'shape') { whoosh(b - 0.3, 0.3, 0.75, 500, 4200, v % 2 ? 0.3 : -0.3, 0.8); thud(b, 43, 0.6); }
    else if (kind === 'tick') tick(b, 0.55, 88 + v / 2, v / 20 - 0.4);
    else if (kind === 'win') [0, 2, 3, 5].forEach((k, i) => bell(b + i * 0.09, tone(k), 0.6, -0.5));
    else if (kind === 'press') { tick(b, 1.6, 86); }
    else if (kind === 'boom') {
      let p = 0; play(t, 1.9, (u) => { p += (30 + 90 * Math.exp(-u / 0.12)) / R; return Math.tanh(Math.sin(TAU * p) * 2.4) * env(u, 0.001, 0.5); }, { to: hits, gain: 0.85 });
      for (const side of [-0.7, 0.7]) { const f = filter(); play(t, 1.9, (u) => Math.tanh(f(noise(), 160 + 7500 * Math.exp(-u / 0.16), 0.6).lp * 2.6) * env(u, 0.001, 0.36), { to: hits, gain: 0.62, pan: side, wet: 0.35 }); }
      for (let k = 0; k < 26; k++) { const u = 0.12 + 1.1 * (k / 26) ** 1.4; pluck(b + u / B, 57 + ((k * 7) % 24), 0.42 * (1 - k / 32), ((k * 0.41) % 1) * 1.6 - 0.8, 0.5, 0.035, hits); }
      whoosh(AT.logo - 1.1, 1.1 * B, 0.8, 5000, 500, 0, 0.9);
    }
  }

  // ---------------------------------------------------------------- the room, and the desk
  const room = bus(), combs = [1557, 1617, 1491, 1422, 1277, 1356, 1188, 1116].map((n) => Math.round(n * 1.09)), allp = [225, 556, 441, 341];
  for (const c of [0, 1]) {
    const x = air[c], y = room[c];
    for (const n of combs) { const m = n + c * 25, buf = new Float32Array(m); let i = 0, low = 0; for (let k = 0; k < LEN; k++) { const o = buf[i]; low = o * 0.72 + low * 0.28; buf[i] = x[k] + low * 0.8; y[k] += o * 0.11; i = (i + 1) % m; } }
    for (const n of allp) { const m = n + c * 25, buf = new Float32Array(m); let i = 0; for (let k = 0; k < LEN; k++) { const o = buf[i], v = y[k]; y[k] = o - v; buf[i] = v + o * 0.5; i = (i + 1) % m; } }
  }
  const duck = new Float32Array(LEN).fill(1); for (let b = 8; b < 23; b++) { const s = Math.round(b * B * R); for (let i = 0; i < 0.26 * R && s + i < LEN; i++) duck[s + i] = Math.min(duck[s + i], mix(0.42, 1, (i / (0.26 * R)) ** 0.8)); }
  // Silence has to be silent: the room is shut when the music stops.
  const hush = Math.round(AT.hush * B * R), out = new Int16Array(LEN * 2), dc = [filter(), filter()];
  let peak = 0; const all = [0, 1].map((c) => { const y = new Float32Array(LEN); for (let i = 0; i < LEN; i++) { const shut = i > hush && i < hush + 0.9 * R ? Math.exp(-(i - hush) / (0.16 * R)) : 1, m = i > hush && i < AT.logo * B * R - 200 ? Math.exp(-(i - hush) / (0.03 * R)) : 1; y[i] = Math.tanh(dc[c](music[c][i] * duck[i] * m * 0.95 + drums[c][i] * 0.95 + hits[c][i] * 0.9 + room[c][i] * 0.6 * shut * duck[i], 24).hp * 1.25); peak = Math.max(peak, Math.abs(y[i])); } return y; });
  const g = 0.9 / peak, fade = 0.7 * R;
  for (let i = 0; i < LEN; i++) for (const c of [0, 1]) out[i * 2 + c] = all[c][i] * g * Math.min(1, (LEN - i) / fade) * 32767;
  return Buffer.from(out.buffer);
}
