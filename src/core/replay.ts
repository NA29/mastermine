import { Game, type BoardSpec, type Move } from './game';
import type { Topology } from './topology';

/** What a player can do to a board. The order is part of saved games and of what the server is sent. */
export const ACTS = ['open', 'mark', 'chord', 'markAll', 'rewind', 'hint'] as const;
export type Act = (typeof ACTS)[number];
/** Milliseconds since the first cube opened, index into ACTS, cube. */
export type Step = [t: number, act: number, cell: number];

export const MAX_STEPS = 6000;

/** Moves on a number instead of a cube. They do the player's counting, so nothing that is compared allows them. */
export const byNumber = ([, act]: Step) => ACTS[act] === 'chord' || ACTS[act] === 'markAll';

export function apply(g: Game, act: Act, cell: number): Move {
  switch (act) {
    case 'open': return g.open(cell);
    case 'mark': return g.mark(cell);
    case 'chord': return g.chord(cell);
    case 'markAll': return g.markAll(cell);
    default: return [];
  }
}

export const isStep = (s: unknown): s is Step =>
  Array.isArray(s) && s.length === 3 && s.every(Number.isInteger) && s[0] >= 0 && s[1] >= 0 && s[1] < ACTS.length && s[2] >= -1;

export interface Played { won: boolean; clean: boolean; ms: number; moves: number; progress: number }

/**
 * Play a recorded game again by the rules. Null when it could not have happened. The first cube opened has to be
 * `start`; flags may come before it.
 */
export function replay(spec: BoardSpec, mines: readonly number[], start: number, steps: readonly Step[]): Played | null {
  const g = new Game(spec);
  if (!g.topo.present[start] || mines.includes(start)) return null;
  let last = 0, clean = true, moves = 0;
  for (const [t, a, cell] of steps) {
    if (t < last) return null;
    last = t;
    const act = ACTS[a]!;
    if (act === 'hint') clean = false;
    else if (act === 'rewind') { clean = false; if (!g.rewind()) return null; }
    else {
      if (act === 'open' && !g.placed) { if (cell !== start || t) return null; g.place(mines, true); }
      if (!apply(g, act, cell).length) return null;
      moves++;
    }
  }
  return { won: g.status === 'won', clean, ms: last, moves, progress: g.progress };
}

/**
 * The fewest clicks that clear a block without flags: one for every open area, one for every number not beside one.
 * Minesweeper players call it 3BV. In Defuse taking out every mine clears it too, so that is a limit as well.
 */
export function rating(topo: Topology, mines: readonly number[], mode: BoardSpec['mode']): number {
  const mined = new Uint8Array(topo.size), done = new Uint8Array(topo.size);
  for (const m of mines) mined[m] = 1;
  const zero = (c: number) => !mined[c] && !topo.neighbors[c]!.some((n) => mined[n]);
  let clicks = 0;
  for (const c of topo.cells) {
    if (done[c] || !zero(c)) continue;
    clicks++;
    const queue = [c];
    done[c] = 1;
    while (queue.length) for (const n of topo.neighbors[queue.pop()!]!) if (!done[n]) { done[n] = 1; if (zero(n)) queue.push(n); }
  }
  for (const c of topo.cells) if (!done[c] && !mined[c]) clicks++;
  return mode === 'sweep' ? Math.min(clicks, mines.length + 1) : clicks;
}
