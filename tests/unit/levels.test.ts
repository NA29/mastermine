import { describe, expect, it } from 'vitest';
import { Game, type BoardSpec } from '../../src/core/game';
import { fairCap, generate } from '../../src/core/generator';
import { LEVELS, MISSIONS, ZONES, daily, dayKey, levelSpec } from '../../src/core/levels';
import { SHAPES, topology, type Dims } from '../../src/core/topology';
import { hint } from '../../src/core/hint';
import { WORDS } from '../../src/words';
import { TUTORIAL, TUTORIAL_START } from '../../src/app/tutorial';

/** Solvable, and with every mine that was asked for. */
const proven = (spec: BoardSpec, start: number) => {
  const l = generate(topology(spec.shape, spec.dims), spec, start);
  return l.proven && l.mines.length === spec.mines;
};

describe('content', () => {
  it('there are 20+ missions over every zone, in order', () => {
    expect(MISSIONS.length).toBeGreaterThanOrEqual(20);
    expect(new Set(MISSIONS.map((s) => s.zone)).size).toBe(ZONES.length);
    expect(MISSIONS.map((s) => s.id)).toEqual(MISSIONS.map((_, k) => k + 1));
    expect(new Set(MISSIONS.map((s) => WORDS[`m${s.id}` as 'm1'])).size).toBe(MISSIONS.length);
  });
  it.each(MISSIONS.map((s) => [s.id, s] as const))('mission %i can always be solved without guessing', (_id, s) => {
    const topo = topology(s.spec.shape, s.spec.dims);
    expect(new Game(s.spec).spec.mines).toBe(s.spec.mines);
    for (let k = 0; k < 5; k++) expect(proven(s.spec, topo.cells[(k * 7919 + 3) % topo.cells.length]!)).toBe(true);
  });
  it.each(SHAPES)('%s works at every level', (shape) => {
    for (const l of Object.keys(LEVELS) as (keyof typeof LEVELS)[]) {
      const s = levelSpec(l, shape, 'classic', 11, true);
      const topo = topology(shape, s.dims);
      expect(proven(s, topo.cells[17]!), l).toBe(true);
    }
  });
});

describe('a first click', () => {
  it.each(SHAPES)('never wins an easy %s outright', (shape) => {
    const t = topology(shape, LEVELS.easy.dims);
    for (let seed = 0; seed < 150; seed++) {
      const s = levelSpec('easy', shape, 'classic', seed, true), start = t.cells[(seed * 31) % t.cells.length]!;
      const g = new Game(s), l = generate(t, s, start);
      g.place(l.mines, l.proven);
      g.open(start);
      expect(g.status, `seed ${seed}`).toBe('playing');
      expect(l.proven).toBe(true);
    }
  });
});

describe('custom blocks', () => {
  it.each(SHAPES)('%s never needs a guess, however thin or crowded', (shape) => {
    for (const d of [[4, 4, 5], [4, 12, 4], [12, 4, 4], [4, 4, 12], [6, 6, 6], [8, 4, 8]] as Dims[]) {
      const t = topology(shape, d);
      for (const mines of [1, fairCap(t, true)]) expect(generate(t, { mines, seed: 3, noGuess: true }, t.cells[7 % t.cells.length]!).proven, `${d} ${mines}`).toBe(true);
    }
  });
});

/** Two touching cubes with the same neighbours can never be told apart by any number. */
const twins = (shape: (typeof SHAPES)[number], dims: readonly [number, number, number]) => {
  const t = topology(shape, dims);
  const sets = t.neighbors.map((n) => new Set(n));
  return t.cells.flatMap((a) => t.neighbors[a]!.filter((b) => b > a && sets[a]!.size === sets[b]!.size && t.neighbors[a]!.every((n) => n === b || sets[b]!.has(n))).map((b) => [a, b]));
};
describe('shapes are fair', () => {
  it.each(SHAPES)('%s has (almost) no twin cubes at standard sizes', (shape) => {
    for (const n of [5, 7, 10]) expect(twins(shape, [n, n, n]).length / topology(shape, [n, n, n]).cells.length, `${n}`).toBeLessThan(0.04);
  });
  it.each(MISSIONS.map((s) => [s.id, s] as const))('mission %i has (almost) no twins', (_i, s) => {
    expect(twins(s.spec.shape, s.spec.dims).length / topology(s.spec.shape, s.spec.dims).cells.length).toBeLessThan(0.04);
  });
});

describe('daily', () => {
  it('is stable for a day and differs between days', () => {
    expect(daily('2027-01-04')).toEqual(daily('2027-01-04'));
    expect(daily('2027-01-04').spec.seed).not.toBe(daily('2027-01-05').spec.seed);
  });
  it('uses the local calendar day', () => expect(dayKey(new Date(2026, 11, 25, 23, 59))).toBe('2026-12-25'));
  it.each([0, 1, 2, 3])('a year of dailies needs no guessing (quarter %i)', (q) => {
    const bad: string[] = [];
    for (let d = q * 92; d < Math.min(366, (q + 1) * 92); d++) {
      const x = daily(dayKey(new Date(2026, 11, 25 + d)));
      if (!proven(x.spec, x.start)) bad.push(`${x.day} ${x.spec.shape} ${x.spec.dims} ${x.spec.mines}`);
    }
    expect(bad).toEqual([]);
  });
});

describe('tutorial', () => {
  it('its board shows every lesson, then wins on hints alone', () => {
    const g = new Game(TUTORIAL.spec);
    const [, , read, flag, chord] = TUTORIAL.lessons;
    g.place(generate(g.topo, g.spec, TUTORIAL_START).mines, true);
    g.open(TUTORIAL_START);
    expect(read!.goal!(g)!.because).toHaveLength(1);
    const f = flag!.goal!(g)!;
    expect(f.cells).toHaveLength(1);
    expect(g.mines[f.cells[0]!]).toBe(1);
    expect(flag!.done(g, -1, false)).toBe(false);
    g.mark(f.cells[0]!);
    expect(flag!.done(g, -1, false)).toBe(true);
    const c = chord!.goal!(g)!;
    expect(c.cells.length).toBeGreaterThan(0);
    // The number stays the same until the last cube around it is open.
    while (chord!.goal!(g)?.because[0] === c.because[0]) { expect(chord!.done(g, -1, false)).toBe(false); g.open(chord!.goal!(g)!.cells[0]!); }
    expect(g.hiddenAround(c.because[0]!)).toEqual([]);
    expect(g.status).toBe('playing');
    for (let k = 0; k < 100 && !g.over; k++) { const h = hint(g); if (h.kind === 'safe') g.open(h.cells[0]!); else g.mark(h.cells[0]!); }
    expect(g.status).toBe('won');
  });
});
