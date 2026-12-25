/** Every sound is synthesised, so there is nothing to download and each one can react to what happened. */
const SCALE = [0, 2, 4, 7, 9];
const note = (step: number, base = 293.66) => base * 2 ** ((SCALE[((step % 5) + 5) % 5]! + 12 * Math.floor(step / 5)) / 12);

export class Sound {
  private ctx: AudioContext | null = null;
  private master!: GainNode;
  private wet!: GainNode;
  private bed!: GainNode;
  private noise!: AudioBuffer;
  private voices = 0;
  private volume = 0.8;
  private ambience = true;

  /** Browsers only allow sound after a gesture. Call from one; repeat calls are free. */
  unlock() {
    if (this.ctx) {
      if (this.ctx.state !== 'running') void this.ctx.resume().catch(() => {});
      return;
    }
    try { this.ctx = new AudioContext({ latencyHint: 'interactive' }); } catch { return; }
    const c = this.ctx;
    const squash = c.createDynamicsCompressor();
    squash.threshold.value = -16; squash.ratio.value = 5; squash.attack.value = 0.003; squash.release.value = 0.2;
    this.master = c.createGain();
    this.master.gain.value = this.volume;
    this.master.connect(squash).connect(c.destination);

    this.noise = c.createBuffer(1, c.sampleRate * 2, c.sampleRate);
    const d = this.noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;

    // A dark, watery room.
    const len = Math.floor(c.sampleRate * 2.2), ir = c.createBuffer(2, len, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const o = ir.getChannelData(ch);
      let low = 0;
      for (let i = 0; i < len; i++) {
        const t = i / len;
        low += (Math.random() * 2 - 1 - low) * (0.5 * (1 - t) ** 2 + 0.03);
        o[i] = low * (1 - t) ** 2.6;
      }
    }
    const room = c.createConvolver();
    room.buffer = ir;
    this.wet = c.createGain();
    this.wet.gain.value = 0.9;
    this.wet.connect(room).connect(this.master);
    this.startBed();
  }

  setVolume(v: number) {
    this.volume = v;
    if (this.ctx) this.master.gain.setTargetAtTime(v, this.ctx.currentTime, 0.03);
  }
  setAmbience(on: boolean) {
    this.ambience = on;
    if (this.ctx) this.bed.gain.setTargetAtTime(on ? 1 : 0, this.ctx.currentTime, 0.6);
  }
  suspend(hidden: boolean) {
    if (!this.ctx) return;
    if (hidden) void this.ctx.suspend().catch(() => {}); else void this.ctx.resume().catch(() => {});
  }

  private startBed() {
    const c = this.ctx!;
    this.bed = c.createGain();
    this.bed.gain.value = 0;
    this.bed.connect(this.master);
    this.bed.gain.setTargetAtTime(this.ambience ? 1 : 0, c.currentTime, 2.5);
    const n = c.createBufferSource();
    n.buffer = this.noise; n.loop = true;
    const f = c.createBiquadFilter();
    f.type = 'lowpass'; f.frequency.value = 210; f.Q.value = 0.4;
    const g = c.createGain();
    g.gain.value = 0.075;
    const lfo = c.createOscillator(), depth = c.createGain();
    lfo.frequency.value = 0.07; depth.gain.value = 95;
    lfo.connect(depth).connect(f.frequency);
    n.connect(f).connect(g).connect(this.bed);
    n.start(); lfo.start();
    [73.42, 110, 146.83].forEach((hz, k) => {
      const o = c.createOscillator(), a = c.createGain(), slow = c.createOscillator(), sg = c.createGain();
      o.type = 'sine'; o.frequency.value = hz * (1 + (k - 1) * 0.0015);
      a.gain.value = 0.014; slow.frequency.value = 0.031 + k * 0.017; sg.gain.value = 0.011;
      slow.connect(sg).connect(a.gain);
      o.connect(a).connect(this.bed);
      o.start(); slow.start();
    });
  }

  private out(pan: number, wet: number, gain: AudioNode) {
    const c = this.ctx!;
    const p = c.createStereoPanner();
    p.pan.value = Math.max(-0.7, Math.min(0.7, pan));
    gain.connect(p);
    p.connect(this.master);
    if (wet) { const s = c.createGain(); s.gain.value = wet; p.connect(s).connect(this.wet); }
  }

  private tone(o: { hz: number; to?: number; type?: OscillatorType; at?: number; len: number; vol: number; pan?: number; wet?: number; attack?: number }) {
    const c = this.ctx;
    if (!c || c.state !== 'running' || this.voices > 44) return;
    const t = c.currentTime + (o.at ?? 0);
    const osc = c.createOscillator(), g = c.createGain();
    osc.type = o.type ?? 'sine';
    osc.frequency.setValueAtTime(o.hz, t);
    if (o.to) osc.frequency.exponentialRampToValueAtTime(o.to, t + o.len);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(o.vol, t + (o.attack ?? 0.003));
    g.gain.exponentialRampToValueAtTime(0.0001, t + o.len);
    osc.connect(g);
    this.out(o.pan ?? 0, o.wet ?? 0.25, g);
    this.voices++;
    osc.onended = () => { this.voices--; };
    osc.start(t); osc.stop(t + o.len + 0.02);
  }

  private hiss(o: { hz: number; to?: number; q?: number; at?: number; len: number; vol: number; pan?: number; wet?: number; type?: BiquadFilterType }) {
    const c = this.ctx;
    if (!c || c.state !== 'running' || this.voices > 44) return;
    const t = c.currentTime + (o.at ?? 0);
    const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    s.buffer = this.noise;
    f.type = o.type ?? 'bandpass'; f.Q.value = o.q ?? 1;
    f.frequency.setValueAtTime(o.hz, t);
    if (o.to) f.frequency.exponentialRampToValueAtTime(o.to, t + o.len);
    g.gain.setValueAtTime(o.vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + o.len);
    s.connect(f).connect(g);
    this.out(o.pan ?? 0, o.wet ?? 0.2, g);
    this.voices++;
    s.onended = () => { this.voices--; };
    s.start(t, Math.random()); s.stop(t + o.len + 0.02);
  }

  /** A cube breaking. Cascades climb the scale as they spread. */
  open(value: number, wave: number, pan: number) {
    const soft = wave ? 0.5 : 1;
    this.hiss({ hz: 1500 + value * 90, q: 1.6, len: 0.06, vol: 0.32 * soft, pan });
    this.tone({ hz: wave ? note(wave + 2) : note(Math.max(0, 5 - value)), len: wave ? 0.24 : 0.34, vol: 0.13 * soft, pan, wet: 0.5, type: 'triangle' });
    this.tone({ hz: 190, to: 90, len: 0.08, vol: 0.22 * soft, pan, wet: 0 });
  }
  flag(on: boolean, pan: number) {
    this.tone({ hz: on ? 330 : 440, to: on ? 495 : 293, type: 'triangle', len: 0.13, vol: 0.2, pan });
    this.hiss({ hz: on ? 2600 : 1700, len: 0.035, vol: 0.22, pan });
  }
  defuse(pan: number) {
    this.hiss({ hz: 3200, q: 4, len: 0.05, vol: 0.3, pan });
    [0, 2, 4].forEach((s, k) => this.tone({ hz: note(5 + s), at: 0.05 + k * 0.055, len: 0.5, vol: 0.12, pan, wet: 0.7 }));
  }
  /** Refused, politely. */
  deny() { this.tone({ hz: 150, to: 120, type: 'triangle', len: 0.11, vol: 0.22, wet: 0 }); }
  focus(on: boolean) { this.tone({ hz: on ? 520 : 390, to: on ? 780 : 290, len: 0.16, vol: 0.07, wet: 0.5 }); }
  tick() { this.hiss({ hz: 2300, q: 3, len: 0.025, vol: 0.14, wet: 0 }); }
  layer(n: number) { this.tone({ hz: note(9 - n, 196), type: 'triangle', len: 0.1, vol: 0.1, wet: 0.2 }); }
  ping() {
    for (let k = 0; k < 3; k++) this.tone({ hz: 1174.7, to: 1160, at: k * 0.34, len: 0.9, vol: 0.11 / (1 + k * 1.8), wet: 0.9, attack: 0.008 });
  }
  boom(pan: number) {
    this.hiss({ type: 'lowpass', hz: 2400, to: 60, q: 0.7, len: 1.5, vol: 1.1, pan, wet: 0.6 });
    this.tone({ hz: 120, to: 26, len: 1.1, vol: 0.95, pan, wet: 0.1 });
    this.tone({ hz: 62, to: 30, type: 'triangle', at: 0.06, len: 1.6, vol: 0.5, wet: 0.4 });
  }
  chain(pan: number) {
    this.hiss({ type: 'lowpass', hz: 900 + Math.random() * 500, to: 90, len: 0.4, vol: 0.32, pan, wet: 0.5 });
    this.tone({ hz: 95 + Math.random() * 30, to: 38, len: 0.3, vol: 0.3, pan, wet: 0.2 });
  }
  /** Cubes being pulled back together. */
  home() { this.hiss({ hz: 180, to: 900, q: 0.8, len: 1.5, vol: 0.13, wet: 0.8 }); }
  pearl(k: number, pan: number) {
    const f = note(5 + (k % 15));
    this.tone({ hz: f, len: 0.8, vol: 0.12, pan, wet: 0.9 });
    this.tone({ hz: f * 2.01, len: 0.4, vol: 0.035, pan, wet: 0.9 });
  }
  win() {
    [0, 2, 4, 5, 7, 9].forEach((s, k) => this.tone({ hz: note(s, 293.66), at: k * 0.09, len: 1.8, vol: 0.12, wet: 0.9, type: 'triangle', pan: (k - 2.5) * 0.18 }));
    [0, 4, 5].forEach((s) => this.tone({ hz: note(s, 146.83), at: 0.55, len: 3, vol: 0.1, wet: 0.8, attack: 0.15 }));
  }
}
export const sound = new Sound();
