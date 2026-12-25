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
const RESTARTS = 40, REPAIRS = 24;

export function generate(topo: Topology, spec: Pick<BoardSpec, 'mines' | 'seed' | 'noGuess'>, start: number): Layout {
  const r = rng(mix(spec.seed, start));
  const near = new Set([start, ...topo.neighbors[start]!]);
  let pool = topo.cells.filter((c) => !near.has(c));
  // Too crowded to spare the whole neighbourhood: only the first cube is guaranteed.
  if (pool.length < spec.mines) pool = topo.cells.filter((c) => c !== start);

  let attempts = 0;
  let best: { mines: Uint8Array; opened: number } | null = null;
  for (let restart = 0; restart < (spec.noGuess ? RESTARTS : 1); restart++) {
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
    if (result.solved) return { mines: list(topo, mines), proven: true, attempts };
    if (!best || result.opened > best.opened) best = { mines, opened: result.opened };
  }
  return { mines: list(topo, best!.mines), proven: false, attempts };
}

const list = (topo: Topology, mines: Uint8Array) => topo.cells.filter((c) => mines[c]);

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
