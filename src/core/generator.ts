import type { BoardSpec } from './game';
import { mix, randInt, rng, type Rng } from './rng';
import { solve } from './solver';
import type { Topology } from './topology';

export interface Layout {
  mines: number[];
  /** True when logic alone finishes the board from `start`. */
  proven: boolean;
  attempts: number;
}

/** Work limit in attempts, not milliseconds, so the same seed gives the same board on slow machines. */
const MOST = 40, SHORT = 3, REPAIRS = 24;

/** Touching cubes with exactly the same neighbours. No number can ever tell them apart. */
export function twins(topo: Topology): number[] {
  const { cells, neighbors } = topo;
  const same = (a: number, b: number) =>
    neighbors[a]!.length === neighbors[b]!.length && neighbors[a]!.every((n) => n === b || neighbors[b]!.includes(n));
  return cells.filter((a) => neighbors[a]!.some((b) => same(a, b)));
}
/** The most mines worth offering. Past this, blocks full of twins cannot be laid out without a guess. */
export function fairCap(topo: Topology, noGuess: boolean): number {
  // Wide and flat is nearly as hard: most cubes are at a face, where numbers have little to go on.
  const flat = Math.min(...topo.dims) <= 5 && topo.cells.length > 250 ? 0.13 : 0.2;
  const share = noGuess ? Math.min(flat, 5.5 / Math.max(1, twins(topo).length)) : 0.2;
  return Math.max(1, Math.floor(topo.cells.length * share));
}

type Ask = Pick<BoardSpec, 'mines' | 'seed' | 'noGuess'>;

/**
 * Thin or tiny blocks cannot always hold the mines that were asked for without a guess somewhere.
 * No guessing is the promise, so then the mines give way: the layout may hold fewer than the spec.
 */
export function generate(topo: Topology, spec: Ask, start: number): Layout {
  // Every fixed board is found well within this. Big blocks take longer per try, so they get fewer.
  let l = attempt(topo, spec, start, Math.max(4, Math.min(MOST, Math.ceil(10_000 / topo.cells.length)))), attempts = l.attempts;
  for (let mines = spec.mines, k = 1; spec.noGuess && !l.proven && mines > 1; k++) {
    mines -= Math.max(1, Math.round(mines * 0.05 * k));
    l = attempt(topo, { ...spec, mines }, start, SHORT);
    attempts += l.attempts;
  }
  return { ...l, attempts };
}

function attempt(topo: Topology, spec: Ask, start: number, restarts: number): Layout {
  const r = rng(mix(spec.seed, start));
  const near = new Set([start, ...topo.neighbors[start]!]);
  let pool = topo.cells.filter((c) => !near.has(c));
  // Too crowded to spare the whole neighbourhood: only the first cube is guaranteed.
  if (pool.length < spec.mines) pool = topo.cells.filter((c) => c !== start);

  let attempts = 0;
  let best: { mines: Uint8Array; opened: number } | null = null;
  /** Solvable, but the first click would win it. Only for blocks that offer nothing better. */
  let over: Uint8Array | null = null;
  for (let restart = 0; restart < (spec.noGuess ? restarts : 1); restart++) {
    let mines = scatter(topo, pool, spec.mines, r);
    if (!spec.noGuess) return { mines: list(topo, mines), proven: false, attempts: 1 };
    let result = solve(topo, mines, start);
    attempts++;
    for (let k = 0; !result.solved && k < REPAIRS; k++) {
      const next = repair(mines, result.stuck, pool, r);
      if (!next) break;
      const tried = solve(topo, next, start);
      attempts++;
      if (tried.opened >= result.opened) { mines = next; result = tried; }
    }
    if (result.solved) {
      if (!instant(topo, mines, start)) return { mines: list(topo, mines), proven: true, attempts };
      over ??= mines;
      continue;
    }
    if (!best || result.opened > best.opened) best = { mines, opened: result.opened };
  }
  if (over) return { mines: list(topo, over), proven: true, attempts };
  return { mines: list(topo, best!.mines), proven: false, attempts };
}

const list = (topo: Topology, mines: Uint8Array) => topo.cells.filter((c) => mines[c]);

/** Does opening the first cube clear the whole block? That is no game, and a best time nobody can beat. */
function instant(topo: Topology, mines: Uint8Array, start: number) {
  const free = (c: number) => !topo.neighbors[c]!.some((n) => mines[n]);
  const seen = new Set([start]);
  for (const c of seen) if (free(c)) for (const n of topo.neighbors[c]!) seen.add(n);
  return seen.size === topo.cells.length - mines.reduce((a, b) => a + b, 0);
}

function scatter(topo: Topology, pool: number[], count: number, r: Rng) {
  const bag = pool.slice();
  const mines = new Uint8Array(topo.size);
  for (let k = 0; k < count; k++) {
    const j = k + randInt(r, bag.length - k);
    [bag[k], bag[j]] = [bag[j]!, bag[k]!];
    mines[bag[k]!] = 1;
  }
  return mines;
}

/** Move one mine out of the tangle that stopped the solver. */
function repair(mines: Uint8Array, stuck: number[], pool: number[], r: Rng) {
  const from = stuck.filter((c) => mines[c]);
  const to = pool.filter((c) => !mines[c]);
  if (!from.length || !to.length) return null;
  const next = mines.slice();
  next[from[randInt(r, from.length)]!] = 0;
  next[to[randInt(r, to.length)]!] = 1;
  return next;
}
