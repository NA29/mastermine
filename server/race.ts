import { DurableObject } from 'cloudflare:workers';
import { Game, type BoardSpec } from '../src/core/game';
import { generate } from '../src/core/generator';
import { LEVELS, levelSpec } from '../src/core/levels';
import { ACTS, MAX_STEPS, apply, byNumber, isStep, type Step } from '../src/core/replay';
import { freshSeed } from '../src/core/rng';
import { SHAPES, topology } from '../src/core/topology';
import { PENALTY, type Block, type FromRoom, type Phase, type Racer, type ToRoom } from '../src/online/wire';
import type { Env } from './http';
import { publicName } from './names';

const SEATS = 4, COUNTDOWN = 3000, BACK = 25_000, MINUTE = 60_000, IDLE = 20 * MINUTE, LIFE = 3 * 60 * MINUTE;

interface Player extends Racer { token: string; socket: WebSocket | null; game: Game | null; steps: Step[]; lockedUntil: number; leftAt: number }

/** One room of up to four players. It lives in memory: when the last one leaves, nothing remains. */
export class RaceRoom extends DurableObject<Env> {
  private players: Player[] = [];
  private phase: Phase = 'lobby';
  private block: Block = { level: 'easy', shape: 'block', mode: 'classic' };
  private race: { n: number; spec: BoardSpec; start: number; mines: number[]; at: number } | null = null;
  private races = 0;
  private nextId = 1;
  private heard = Date.now();
  private watch: ReturnType<typeof setInterval> | undefined;

  async open() {
    if (await this.ctx.storage.get('open')) return false;
    await this.ctx.storage.put('open', true);
    await this.ctx.storage.setAlarm(Date.now() + LIFE);
    return true;
  }
  /** Rooms close by themselves, played in or not. */
  override async alarm() {
    if (this.players.some((p) => p.socket) && Date.now() - this.heard < IDLE) return this.ctx.storage.setAlarm(Date.now() + IDLE);
    for (const p of this.players) p.socket?.close(1000, 'idle');
    await this.ctx.storage.deleteAll();
  }

  override async fetch() {
    const { 0: client, 1: socket } = new WebSocketPair();
    socket.accept();
    if (!(await this.ctx.storage.get('open'))) { this.refuse(socket, 'gone'); return new Response(null, { status: 101, webSocket: client }); }
    let me: Player | null = null, budget = 60, filled = Date.now();
    socket.addEventListener('message', (e) => {
      // Far more than anyone plays, far less than a flood.
      const now = Date.now();
      budget = Math.min(60, budget + (now - filled) * 0.04); filled = now;
      if (--budget < 0 || typeof e.data !== 'string' || e.data.length > 600) return socket.close(1008, 'too much');
      this.heard = now;
      let m: ToRoom;
      try { m = JSON.parse(e.data) as ToRoom; } catch { return; }
      if (!m || typeof m !== 'object') return;
      if (m.t === 'ping') return this.tell(socket, { t: 'pong' });
      if (!me) { if (m.t === 'hi') me = this.enter(socket, m.name, m.token); return; }
      if (me.socket === socket) this.hear(me, m);
    });
    const gone = () => { if (me?.socket === socket) this.exit(me); };
    socket.addEventListener('close', gone);
    socket.addEventListener('error', gone);
    this.watch ??= setInterval(() => { if (Date.now() - this.heard > IDLE) for (const p of this.players) p.socket?.close(1000, 'idle'); }, MINUTE);
    return new Response(null, { status: 101, webSocket: client });
  }

  private tell(s: WebSocket | null, m: FromRoom) { try { s?.send(JSON.stringify(m)); } catch { /* its close event follows */ } }
  private refuse(s: WebSocket, why: 'gone' | 'full' | 'started') { this.tell(s, { t: 'bad', why }); s.close(1000, why); }
  private all() {
    const players = this.players.map(({ id, name, host, ready, here, racing, progress, ms, wins }): Racer => ({ id, name, host, ready, here, racing, progress, ms, wins }));
    for (const p of this.players) this.tell(p.socket, { t: 'room', you: p.id, phase: this.phase, block: this.block, players });
  }

  private enter(socket: WebSocket, name: unknown, token: unknown): Player | null {
    if (typeof token !== 'string' || !/^[0-9a-f]{32}$/.test(token)) { socket.close(1008, 'token'); return null; }
    let p = this.players.find((x) => x.token === token);
    if (p) { const old = p.socket; p.socket = socket; p.here = true; old?.close(1000, 'elsewhere'); }
    else {
      // Whoever left makes room, except in the middle of a race.
      if (this.players.length >= SEATS && this.phase !== 'run') { const k = this.players.findIndex((x) => !x.here); if (k >= 0) this.players.splice(k, 1); }
      if (this.players.length >= SEATS) { this.refuse(socket, 'full'); return null; }
      p = { id: this.nextId++, name: '', host: false, ready: false, here: true, racing: false, progress: 0, ms: null, wins: 0, token, socket, game: null, steps: [], lockedUntil: 0, leftAt: 0 };
      this.players.push(p);
    }
    p.name = publicName(name) ?? '';
    this.crown();
    this.all();
    if (p.racing && this.race && this.phase === 'run') this.send(p);
    return p;
  }
  private exit(p: Player) {
    p.here = false; p.socket = null; p.ready = false; p.leftAt = Date.now();
    // Lifts and tunnels: whoever drops out has a while to come back before the race goes on without them.
    if (p.racing) setTimeout(() => { this.settle(); this.all(); }, BACK + 100);
    if (this.phase === 'lobby') this.players = this.players.filter((x) => x !== p);
    this.crown();
    this.settle();
    this.all();
    if (!this.players.some((x) => x.here)) { clearInterval(this.watch ?? null); this.watch = undefined; }
  }
  /** Somebody present has to be able to start the race. */
  private crown() {
    if (this.players.some((p) => p.host && p.here)) return;
    for (const p of this.players) p.host = false;
    const next = this.players.find((p) => p.here);
    if (next) { next.host = true; }
  }

  private hear(p: Player, m: ToRoom) {
    switch (m.t) {
      case 'hi': p.name = publicName(m.name) ?? ''; return this.all();
      case 'set': {
        const b = m.block;
        if (!p.host || this.phase !== 'lobby' || !b || !Object.hasOwn(LEVELS, b.level) || !SHAPES.includes(b.shape) || (b.mode !== 'classic' && b.mode !== 'sweep')) return;
        this.block = { level: b.level, shape: b.shape, mode: b.mode };
        return this.all();
      }
      case 'ready': if (this.phase !== 'lobby') return; p.ready = !!m.on; return this.all();
      case 'start': return this.begin(p);
      case 'again':
        if (this.phase !== 'over') return;
        this.phase = 'lobby';
        this.players = this.players.filter((x) => x.here);
        for (const x of this.players) { x.ready = x === p; x.racing = false; x.progress = 0; x.ms = null; }
        this.crown();
        return this.all();
      case 'step': return this.step(p, m);
    }
  }

  private begin(p: Player) {
    const { level, shape, mode } = this.block, here = this.players.filter((x) => x.here);
    if (!p.host || this.phase !== 'lobby' || here.length < 2 || here.some((x) => !x.ready && !x.host)) return;
    this.phase = 'lay';
    this.all();
    const spec = levelSpec(level, shape, mode, freshSeed(), true), topo = topology(shape, spec.dims);
    const start = topo.cells[Math.floor(Math.random() * topo.cells.length)]!;
    const { mines } = generate(topo, spec, start);
    this.race = { n: ++this.races, spec, start, mines, at: Date.now() + COUNTDOWN };
    this.phase = 'run';
    for (const x of here) {
      x.game = new Game(spec);
      x.game.place(mines, true);
      Object.assign(x, { racing: true, progress: 0, ms: null, steps: [], lockedUntil: 0 });
      this.send(x);
    }
    this.all();
  }
  /** Everything needed to start this race, or to walk back into it. */
  private send(p: Player) {
    const { n, spec, start, mines, at } = this.race!;
    this.tell(p.socket, { t: 'go', n, spec, start, mines, in: at - Date.now(), steps: p.steps });
  }

  private step(p: Player, m: { n: number; k: number; s: Step }) {
    const { race } = this, g = p.game, now = Date.now();
    if (!race || !g || !p.racing || p.ms !== null || m.n !== race.n || m.k < p.steps.length) return;
    const act = isStep(m.s) ? ACTS[m.s[1]!] : undefined;
    // The game waits ten seconds after a mine. A little less here, since the two moves may not travel equally fast.
    const early = now < race.at - 500 || now < p.lockedUntil;
    const legal = m.k === p.steps.length && !early && act && act !== 'hint' && act !== 'rewind' && !byNumber(m.s) && p.steps.length < MAX_STEPS
      && (p.steps.length > 0 || (act === 'open' && m.s[2] === race.start)) && apply(g, act, m.s[2]).length > 0;
    if (!legal) return this.send(p);
    p.steps.push(m.s);
    if (g.status === 'lost') { g.rewind(); p.lockedUntil = now + PENALTY - 1000; }
    p.progress = g.progress;
    if (g.status === 'won') {
      p.ms = Math.max(1, now - race.at);
      if (!this.players.some((x) => x !== p && x.racing && x.ms !== null)) p.wins++;
      this.settle();
      return this.all();
    }
    for (const x of this.players) if (x !== p) this.tell(x.socket, { t: 'at', id: p.id, progress: p.progress, ms: null });
  }
  /** The race is over once nobody present is still playing. */
  private settle() {
    if (this.phase === 'run' && !this.players.some((x) => x.racing && x.ms === null && (x.here || Date.now() - x.leftAt < BACK))) this.phase = 'over';
  }
}
