import type { Topology } from './topology';

/**
 * What the player can know. `known` is -1 for a closed cube, otherwise the number shown.
 * Flags are deliberately not part of it: they are opinions, not facts.
 */
export interface View {
  topo: Topology;
  known: Int8Array;
  /** Mines not found yet. */
  minesLeft: number;
}

export type Rule = 'number' | 'compare' | 'cases' | 'count';

export interface Deduction {
  rule: Rule;
  safe: number[];
  mines: number[];
  /** The open numbers that justify it. */
  because: number[];
  /** For compare: how many more mines the first number needs than the second. */
  extra?: number;
}

/**
 * light: what a patient person could work out. Used to build boards.
 * full: everything that can be found quickly. Used for hints, where missing a move is worse than being slow.
 */
export type Effort = 'light' | 'full';
const LIMITS = { light: { cells: 22, nodes: 4_000 }, full: { cells: 48, nodes: 60_000 } };
const PROBE_BUDGET = 1500;

interface Constraint { from: number; need: number; cells: number[] }

/** Finds cubes that are certainly safe or certainly mined, simplest reasoning first. */
export class Solver {
  /** 0 unknown, 1 proven safe, 2 proven mine. */
  readonly mark: Uint8Array;
  private readonly stamp: Int32Array;
  private tick = 0;

  constructor(readonly view: View, private readonly effort: Effort = 'full') {
    this.mark = new Uint8Array(view.topo.size);
    this.stamp = new Int32Array(view.topo.size);
  }

  private constraint(i: number): Constraint | null {
    const { known, topo } = this.view;
    // While building, a 0 has already opened everything around it. A player may have flagged a cube there first.
    if (known[i]! < 0 || (!known[i] && this.effort === 'light')) return null;
    let need = known[i]!;
    const cells: number[] = [];
    for (const n of topo.neighbors[i]!) {
      if (known[n] !== -1) continue;
      if (this.mark[n] === 2) need--;
      else if (this.mark[n] === 0) cells.push(n);
    }
    return cells.length ? { from: i, need, cells } : null;
  }

  private learn(d: Deduction) {
    for (const i of d.safe) this.mark[i] = 1;
    for (const i of d.mines) this.mark[i] = 2;
    return d;
  }

  /** One deduction, or null when logic has run out. */
  step(): Deduction | null {
    const all: Constraint[] = [];
    // When building boards, take every easy deduction in one pass. Hints want exactly one, with its reason.
    const batch: Deduction = { rule: 'number', safe: [], mines: [], because: [] };
    for (const i of this.view.topo.cells) {
      const c = this.constraint(i);
      if (!c) continue;
      const d = this.single(c);
      if (d) {
        this.learn(d);
        if (this.effort === 'full') return d;
        batch.safe.push(...d.safe);
        batch.mines.push(...d.mines);
      } else all.push(c);
    }
    if (batch.safe.length || batch.mines.length) return batch;
    const d = this.compare(all) ?? this.cases(all);
    return d && this.learn(d);
  }

  single(c: Constraint): Deduction | null {
    if (c.need === 0) return { rule: 'number', safe: c.cells, mines: [], because: [c.from] };
    if (c.need === c.cells.length) return { rule: 'number', safe: [], mines: c.cells, because: [c.from] };
    return null;
  }

  /** If A needs k more mines than B, and only k cells of A lie outside B, those are mines and B's extras are safe. */
  private compare(all: Constraint[]): Deduction | null {
    const { topo } = this.view;
    const byCell = new Map(all.map((c) => [c.from, c]));
    let best: Deduction | null = null, bestSize = 0;
    for (const a of all) {
      const t = ++this.tick;
      for (const c of a.cells) this.stamp[c] = t;
      const tried = new Set<number>([a.from]);
      for (const cell of a.cells)
        for (const from of topo.neighbors[cell]!) {
          if (tried.has(from)) continue;
          tried.add(from);
          const b = byCell.get(from);
          if (!b || a.need < b.need) continue;
          let shared = 0;
          for (const c of b.cells) if (this.stamp[c] === t) shared++;
          if (a.cells.length - shared !== a.need - b.need) continue;
          const inB = new Set(b.cells);
          const mines = a.cells.filter((c) => !inB.has(c));
          const safe = b.cells.filter((c) => this.stamp[c] !== t);
          if (!mines.length && !safe.length) continue;
          const d: Deduction = { rule: 'compare', safe, mines, because: [a.from, b.from], extra: a.need - b.need };
          const size = a.cells.length + b.cells.length;
          if (!best || size < bestSize) { best = d; bestSize = size; }
        }
    }
    return best;
  }

  /** Enumerate every arrangement of each connected group of constraints, then apply the global mine count. */
  private cases(all: Constraint[]): Deduction | null {
    const { topo, known } = this.view;
    let left = this.view.minesLeft;
    let open = 0;
    const unknown: number[] = [];
    for (const i of topo.cells) {
      if (known[i] !== -1) continue;
      open++;
      if (this.mark[i] === 2) left--;
      else if (this.mark[i] === 0) unknown.push(i);
    }
    if (!open || !unknown.length) return null;
    if (left === 0) return { rule: 'count', safe: unknown, mines: [], because: [] };
    if (left === unknown.length) return { rule: 'count', safe: [], mines: unknown, because: [] };

    const limit = LIMITS[this.effort];
    const groups = this.groups(all);
    let complete = true;
    const tallies: Tally[] = [];
    let covered = 0;
    for (const g of groups) {
      covered += g.cells.length;
      const tally = g.cells.length <= limit.cells ? enumerate(g, left, limit.nodes) : null;
      if (!tally) {
        complete = false;
        if (this.effort === 'light') continue;
        const { safe, mines } = probe(g);
        if (safe.length || mines.length)
          return { rule: 'cases', safe, mines, because: g.constraints.map((c) => c.from) };
        continue;
      }
      tallies.push(tally);
      const safe: number[] = [], mines: number[] = [];
      g.cells.forEach((c, k) => {
        if (!tally.canMine[k]) safe.push(c);
        else if (!tally.canSafe[k]) mines.push(c);
      });
      if (safe.length || mines.length)
        return { rule: 'cases', safe, mines, because: g.constraints.map((c) => c.from) };
    }
    if (!complete) return null;

    // Global count: the far, untouched cubes hold whatever the groups do not.
    const far = unknown.length - covered;
    const reach = (skip: number) => {
      let sums = new Set([0]);
      tallies.forEach((t, k) => {
        if (k === skip) return;
        const next = new Set<number>();
        for (const s of sums) for (const n of t.byCount.keys()) next.add(s + n);
        sums = next;
      });
      return sums;
    };
    const touching = new Set(all.flatMap((c) => c.cells));
    const totals = [...reach(-1)].filter((s) => s <= left && left - s <= far);
    if (far > 0 && totals.length) {
      const farCells = () => unknown.filter((c) => !touching.has(c));
      if (totals.every((s) => s === left)) return { rule: 'count', safe: farCells(), mines: [], because: [] };
      if (totals.every((s) => left - s === far)) return { rule: 'count', safe: [], mines: farCells(), because: [] };
    }
    for (let k = 0; k < tallies.length; k++) {
      const others = [...reach(k)];
      const t = tallies[k]!, g = groups[k]!;
      const canMine = new Uint8Array(g.cells.length), canSafe = new Uint8Array(g.cells.length);
      for (const [n, seen] of t.byCount) {
        if (!others.some((o) => o + n <= left && left - o - n <= far)) continue;
        for (let c = 0; c < g.cells.length; c++) {
          canMine[c]! |= seen.mine[c]!;
          canSafe[c]! |= seen.safe[c]!;
        }
      }
      const safe = g.cells.filter((_, c) => !canMine[c] && canSafe[c]);
      const mines = g.cells.filter((_, c) => canMine[c] && !canSafe[c]);
      if (safe.length || mines.length)
        return { rule: 'count', safe, mines, because: g.constraints.map((c) => c.from) };
    }
    return null;
  }

  private groups(all: Constraint[]): Group[] {
    const owner = new Map<number, number[]>();
    all.forEach((c, k) => c.cells.forEach((cell) => {
      const l = owner.get(cell);
      if (l) l.push(k); else owner.set(cell, [k]);
    }));
    const seen = new Uint8Array(all.length);
    const out: Group[] = [];
    for (let k = 0; k < all.length; k++) {
      if (seen[k]) continue;
      seen[k] = 1;
      const queue = [k], cells: number[] = [], has = new Set<number>();
      for (let q = 0; q < queue.length; q++)
        for (const cell of all[queue[q]!]!.cells) {
          if (has.has(cell)) continue;
          has.add(cell);
          cells.push(cell);
          for (const o of owner.get(cell)!) if (!seen[o]) { seen[o] = 1; queue.push(o); }
        }
      out.push({ cells, constraints: queue.map((q) => all[q]!) });
    }
    return out.sort((a, b) => a.cells.length - b.cells.length);
  }
}


interface Group { cells: number[]; constraints: Constraint[] }
interface Seen { mine: Uint8Array; safe: Uint8Array }
interface Tally { canMine: Uint8Array; canSafe: Uint8Array; byCount: Map<number, Seen> }

/** Null when the group is too tangled to finish within budget. Nothing is concluded from a partial search. */
function enumerate(g: Group, maxMines: number, budget: number): Tally | null {
  const n = g.cells.length;
  const at = new Map(g.cells.map((c, k) => [c, k]));
  const touch: number[][] = Array.from({ length: n }, () => []);
  const need = g.constraints.map((c) => c.need);
  const free = g.constraints.map((c) => c.cells.length);
  g.constraints.forEach((c, k) => c.cells.forEach((cell) => touch[at.get(cell)!]!.push(k)));

  const val = new Uint8Array(n);
  const byCount = new Map<number, Seen>();
  let nodes = 0;

  const walk = (k: number, used: number): boolean => {
    if (++nodes > budget) return false;
    if (k === n) {
      let s = byCount.get(used);
      if (!s) byCount.set(used, (s = { mine: new Uint8Array(n), safe: new Uint8Array(n) }));
      for (let c = 0; c < n; c++) (val[c] ? s.mine : s.safe)[c] = 1;
      return true;
    }
    for (let v = 0; v <= 1; v++) {
      if (used + v > maxMines) continue;
      let ok = true;
      for (const c of touch[k]!) {
        need[c]! -= v;
        free[c]!--;
        if (need[c]! < 0 || need[c]! > free[c]!) ok = false;
      }
      val[k] = v;
      const go = !ok || walk(k + 1, used + v);
      for (const c of touch[k]!) { need[c]! += v; free[c]!++; }
      if (!go) return false;
    }
    return true;
  };
  if (!walk(0, 0)) return null;
  const canMine = new Uint8Array(n), canSafe = new Uint8Array(n);
  for (const s of byCount.values())
    for (let c = 0; c < n; c++) { canMine[c]! |= s.mine[c]!; canSafe[c]! |= s.safe[c]!; }
  return { canMine, canSafe, byCount };
}

/**
 * For groups too big to enumerate: look for one arrangement with each cube mined, and one with it safe.
 * If a finished search finds none, the opposite is certain. Ignores the global count, which only makes
 * it miss things, never wrong.
 */
function probe(g: Group): { safe: number[]; mines: number[] } {
  const n = g.cells.length;
  const at = new Map(g.cells.map((c, k) => [c, k]));
  const lists = g.constraints.map((c) => c.cells.map((x) => at.get(x)!));
  const touch: number[][] = Array.from({ length: n }, () => []);
  lists.forEach((l, k) => l.forEach((c) => touch[c]!.push(k)));
  const need = g.constraints.map((c) => c.need);
  const free = lists.map((l) => l.length);
  const val = new Int8Array(n).fill(-1);
  const trail: number[] = [];
  const seen = [new Uint8Array(n), new Uint8Array(n)] as const;
  let nodes = 0;

  const undo = (to: number) => {
    while (trail.length > to) {
      const c = trail.pop()!;
      for (const k of touch[c]!) { need[k]! += val[c]!; free[k]!++; }
      val[c] = -1;
    }
  };
  const assign = (cell: number, v: number): boolean => {
    const queue: number[] = [cell, v];
    while (queue.length) {
      const w = queue.pop()!, c = queue.pop()!;
      if (val[c] !== -1) { if (val[c] !== w) return false; continue; }
      val[c] = w;
      trail.push(c);
      let ok = true;
      for (const k of touch[c]!) { need[k]! -= w; free[k]!--; if (need[k]! < 0 || need[k]! > free[k]!) ok = false; }
      if (!ok) return false;
      for (const k of touch[c]!) {
        if (!free[k] || (need[k] !== 0 && need[k] !== free[k])) continue;
        const forced = need[k] === 0 ? 0 : 1;
        for (const o of lists[k]!) if (val[o] === -1) queue.push(o, forced);
      }
    }
    return true;
  };
  /** 1 found, 0 impossible, -1 out of budget. */
  const search = (budget: number): 1 | 0 | -1 => {
    if (nodes > budget) return -1;
    nodes++;
    let pick = -1, tight = Infinity;
    for (let k = 0; k < lists.length; k++) {
      if (free[k]! > 0 && free[k]! < tight) { tight = free[k]!; pick = k; }
    }
    if (pick < 0) {
      for (let c = 0; c < n; c++) seen[val[c] as 0 | 1][c] = 1;
      return 1;
    }
    const cell = lists[pick]!.find((c) => val[c] === -1)!;
    const first = need[pick]! * 2 > free[pick]! ? 1 : 0;
    for (const v of [first, 1 - first]) {
      const mark = trail.length;
      if (assign(cell, v)) {
        const r = search(budget);
        if (r) { undo(mark); return r; }
      }
      undo(mark);
    }
    return 0;
  };

  const safe: number[] = [], mines: number[] = [];
  for (let c = 0; c < n; c++)
    for (const v of [0, 1] as const) {
      if (seen[v][c]) continue;
      const r = assign(c, v) ? search((nodes = 0) + PROBE_BUDGET) : 0;
      undo(0);
      if (r === 0) (v ? safe : mines).push(g.cells[c]!);
    }
  return { safe, mines };
}

export interface Solution {
  solved: boolean;
  /** Safe cubes opened by logic alone. */
  opened: number;
  /** How often each kind of reasoning was needed. */
  used: Record<Rule, number>;
  /** Closed cubes touching the opened region when logic stopped: the tangle itself. */
  stuck: number[];
}

/** Plays a full board from one opening cube using logic only. Never looks at a mine it has not proven. */
export function solve(topo: Topology, mines: Uint8Array, start: number): Solution {
  const known = new Int8Array(topo.size).fill(-1);
  let mineCount = 0;
  for (const i of topo.cells) if (mines[i]) mineCount++;
  const value = (i: number) => {
    let v = 0;
    for (const n of topo.neighbors[i]!) v += mines[n]!;
    return v;
  };
  const solver = new Solver({ topo, known, minesLeft: mineCount }, 'light');
  const used: Record<Rule, number> = { number: 0, compare: 0, cases: 0, count: 0 };
  let opened = 0;
  const total = topo.cells.length - mineCount;
  const reveal = (from: number) => {
    const queue = [from];
    while (queue.length) {
      const i = queue.pop()!;
      if (known[i] !== -1) continue;
      if (mines[i]) throw new Error('solver opened a mine');
      known[i] = value(i);
      opened++;
      if (!known[i]) for (const n of topo.neighbors[i]!) if (known[n] === -1) queue.push(n);
    }
  };
  reveal(start);
  while (opened < total) {
    const d = solver.step();
    if (!d) break;
    used[d.rule]++;
    for (const i of d.safe) reveal(i);
  }
  const stuck = opened < total
    ? topo.cells.filter((i) => known[i] === -1 && topo.neighbors[i]!.some((n) => known[n] !== -1))
    : [];
  return { solved: opened === total, opened, used, stuck };
}
