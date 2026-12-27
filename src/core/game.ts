import { topology, type Dims, type ShapeId, type Topology } from './topology';

export type Mode = 'classic' | 'sweep';

export interface BoardSpec {
  shape: ShapeId;
  dims: Dims;
  mines: number;
  mode: Mode;
  seed: number;
  noGuess: boolean;
}

export const HIDDEN = 0, OPEN = 1, FLAGGED = 2;

export type Status = 'ready' | 'playing' | 'won' | 'lost';

export type GameEvent =
  /** wave: steps from the cube that started the cascade, for staggering. */
  | { t: 'open'; i: number; value: number; wave: number }
  | { t: 'flag'; i: number; on: boolean }
  | { t: 'defuse'; i: number; value: number }
  | { t: 'value'; i: number; value: number }
  | { t: 'boom'; i: number; cause: 'opened' | 'misdefused' }
  | { t: 'won' };

/** What one player action did. Empty when it was not legal. */
export type Move = GameEvent[];

export interface Saved {
  spec: BoardSpec;
  status: Status;
  mines: number[];
  state: string;
  proven: boolean;
}

/** The most mines a board accepts. Leaves the first cube free. */
export const maxMines = (topo: Topology) => Math.max(1, Math.min(topo.cells.length - 1, Math.floor(topo.cells.length * 0.4)));

export class Game {
  readonly topo: Topology;
  spec: BoardSpec;
  status: Status = 'ready';
  readonly state: Uint8Array;
  /** Remaining mines touching each cell. Only open cells' values are known to the player. */
  readonly values: Uint8Array;
  readonly mines: Uint8Array;
  /** True when the solver showed the board needs no guessing. */
  proven = false;
  placed = false;
  detonated = -1;
  private safeLeft = 0;
  private realMines = 0;
  private flags = 0;
  private undo: { state: Uint8Array; values: Uint8Array; mines: Uint8Array } | null = null;

  constructor(spec: BoardSpec) {
    this.topo = topology(spec.shape, spec.dims);
    this.spec = { ...spec, mines: Math.max(1, Math.min(spec.mines, maxMines(this.topo))) };
    this.state = new Uint8Array(this.topo.size);
    this.values = new Uint8Array(this.topo.size);
    this.mines = new Uint8Array(this.topo.size);
  }

  /** Mines not yet flagged (classic) or defused (sweep). Negative when over-flagged. */
  get minesLeft() {
    return this.placed ? this.realMines - this.flags : this.spec.mines - this.flags;
  }
  get safeRemaining() {
    return this.placed ? this.safeLeft : this.topo.cells.length - this.spec.mines;
  }
  /** 0..1 share of safe cubes opened. */
  get progress() {
    const total = this.topo.cells.length - this.spec.mines;
    return total ? 1 - this.safeRemaining / total : 1;
  }
  get over() {
    return this.status === 'won' || this.status === 'lost';
  }

  /** A new layout may hold fewer mines than were asked for. A saved one may too, but there they were defused. */
  place(mines: readonly number[], proven: boolean, saved = false) {
    if (this.placed) throw new Error('mines already placed');
    if (!saved && mines.length !== this.spec.mines) this.spec = { ...this.spec, mines: mines.length };
    this.mines.fill(0);
    for (const m of mines) this.mines[m] = 1;
    this.placed = true;
    this.proven = proven;
    this.recount();
  }

  private recount() {
    const { cells, neighbors } = this.topo;
    this.values.fill(0);
    this.realMines = this.safeLeft = this.flags = 0;
    for (const i of cells) {
      if (this.mines[i]) {
        this.realMines++;
        for (const n of neighbors[i]!) this.values[n]!++;
      } else if (this.state[i] !== OPEN) this.safeLeft++;
      if (this.state[i] === FLAGGED) this.flags++;
    }
  }

  hiddenAround(i: number) {
    return this.topo.neighbors[i]!.filter((n) => this.state[n] === HIDDEN);
  }
  flagsAround(i: number) {
    let c = 0;
    for (const n of this.topo.neighbors[i]!) if (this.state[n] === FLAGGED) c++;
    return c;
  }
  /** A number whose hidden cubes can all be opened right now. */
  canChord(i: number) {
    return this.state[i] === OPEN && this.values[i]! > 0 && this.spec.mode === 'classic' &&
      this.flagsAround(i) === this.values[i] && this.hiddenAround(i).length > 0;
  }
  /** A number whose hidden cubes must all be mines. */
  canMarkAll(i: number) {
    if (this.state[i] !== OPEN || !this.values[i]) return false;
    const hidden = this.hiddenAround(i).length;
    return hidden > 0 && hidden + this.flagsAround(i) === this.values[i];
  }

  open(i: number): Move {
    if (!this.placed || this.over || !this.topo.present[i] || this.state[i] !== HIDDEN) return [];
    return this.play((ev) => this.reveal([i], ev));
  }

  /** Classic: toggle a flag. Sweep: defuse. */
  mark(i: number): Move {
    if (this.over || !this.topo.present[i] || this.state[i] === OPEN) return [];
    if (this.spec.mode === 'sweep') return this.placed ? this.play((ev) => this.defuse([i], ev)) : [];
    const on = this.state[i] === HIDDEN;
    this.state[i] = on ? FLAGGED : HIDDEN;
    this.flags += on ? 1 : -1;
    return [{ t: 'flag', i, on }];
  }

  chord(i: number): Move {
    return !this.over && this.canChord(i) ? this.play((ev) => this.reveal(this.hiddenAround(i), ev)) : [];
  }

  markAll(i: number): Move {
    if (this.over || !this.canMarkAll(i)) return [];
    const targets = this.hiddenAround(i);
    return this.spec.mode === 'sweep' ? this.play((ev) => this.defuse(targets, ev)) : targets.flatMap((n) => this.mark(n));
  }

  /**
   * After cubes were flagged: every number that got its last flag opens the rest around it, and whatever number that
   * uncovers may go on. One chord at a time, with how far it has spread, so each can be recorded and shown.
   */
  *domino(flagged: readonly number[]): Generator<{ i: number; far: number; move: Move }> {
    let ring = new Set(flagged.flatMap((f) => this.topo.neighbors[f]!));
    for (let far = 1; ring.size; far++) {
      const next = new Set<number>();
      for (const i of ring) {
        const move = this.chord(i);
        if (!move.length) continue;
        yield { i, far, move };
        if (this.over) return;
        for (const e of move) if (e.t === 'open' && e.value) next.add(e.i);
      }
      ring = next;
    }
  }

  /** Take back the move that lost the game. */
  rewind(): boolean {
    if (this.status !== 'lost' || !this.undo) return false;
    this.state.set(this.undo.state);
    this.values.set(this.undo.values);
    this.mines.set(this.undo.mines);
    this.undo = null;
    this.detonated = -1;
    this.status = 'playing';
    this.recount();
    return true;
  }

  private play(act: (ev: GameEvent[]) => void): Move {
    this.undo = { state: this.state.slice(), values: this.values.slice(), mines: this.mines.slice() };
    this.status = 'playing';
    const ev: GameEvent[] = [];
    act(ev);
    if (this.status === 'playing' && this.safeLeft === 0) {
      this.status = 'won';
      ev.push({ t: 'won' });
    }
    return ev;
  }

  private lose(i: number, cause: 'opened' | 'misdefused', ev: GameEvent[]) {
    this.status = 'lost';
    this.detonated = i;
    ev.push({ t: 'boom', i, cause });
  }

  private reveal(start: number[], ev: GameEvent[]) {
    const bad = start.find((i) => this.mines[i]);
    if (bad !== undefined) return this.lose(bad, 'opened', ev);
    let ring = start;
    for (let wave = 0; ring.length; wave++) {
      const next: number[] = [];
      for (const i of ring) {
        if (this.state[i] !== HIDDEN || this.mines[i]) continue;
        this.state[i] = OPEN;
        this.safeLeft--;
        ev.push({ t: 'open', i, value: this.values[i]!, wave });
        if (!this.values[i]) for (const n of this.topo.neighbors[i]!) if (this.state[n] === HIDDEN) next.push(n);
      }
      ring = next;
    }
  }

  private defuse(targets: number[], ev: GameEvent[]) {
    const bad = targets.find((i) => !this.mines[i]);
    if (bad !== undefined) return this.lose(bad, 'misdefused', ev);
    const zeros: number[] = [];
    for (const i of targets) {
      this.mines[i] = 0;
      this.realMines--;
      this.state[i] = OPEN;
      for (const n of this.topo.neighbors[i]!) this.values[n]!--;
    }
    const seen = new Set<number>();
    for (const i of targets) {
      ev.push({ t: 'defuse', i, value: this.values[i]! });
      seen.add(i);
      if (!this.values[i]) zeros.push(i);
    }
    for (const i of targets)
      for (const n of this.topo.neighbors[i]!) {
        if (seen.has(n) || this.state[n] !== OPEN) continue;
        seen.add(n);
        ev.push({ t: 'value', i: n, value: this.values[n]! });
        if (!this.values[n]) zeros.push(n);
      }
    const ring = new Set<number>();
    for (const z of zeros) for (const n of this.topo.neighbors[z]!) if (this.state[n] === HIDDEN) ring.add(n);
    this.reveal([...ring], ev);
  }

  save(): Saved {
    return this.write(this.status, this.placed ? this.mines : null, this.state);
  }
  /** A lost game as it stood before the move that lost it. */
  saveBefore(): Saved | null {
    return this.status === 'lost' && this.undo ? this.write('playing', this.undo.mines, this.undo.state) : null;
  }
  private write(status: Status, mines: Uint8Array | null, state: Uint8Array): Saved {
    return {
      spec: this.spec, status, proven: this.proven,
      mines: mines ? this.topo.cells.filter((i) => mines[i]) : [],
      state: this.topo.cells.map((i) => state[i]).join(''),
    };
  }

  static load(s: Saved): Game {
    const g = new Game(s.spec);
    if (s.state.length !== g.topo.cells.length || /[^012]/.test(s.state)) throw new Error('bad save');
    g.topo.cells.forEach((c, k) => (g.state[c] = +s.state[k]!));
    if (s.mines.length) {
      if (s.mines.some((m) => !g.topo.present[m])) throw new Error('bad save');
      g.place(s.mines, s.proven, true);
    } else g.recountFlags();
    g.status = s.status;
    return g;
  }
  private recountFlags() {
    this.flags = this.topo.cells.filter((i) => this.state[i] === FLAGGED).length;
  }
}
