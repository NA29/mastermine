import { describe, expect, it } from 'vitest';
import { FLAGGED, Game, HIDDEN, OPEN, maxMines, type BoardSpec } from '../../src/core/game';
import { generate } from '../../src/core/generator';
import { rng, randInt } from '../../src/core/rng';
import { Solver, solve } from '../../src/core/solver';
import { SHAPES, coords, topology } from '../../src/core/topology';
import { hint } from '../../src/core/hint';

const spec = (over: Partial<BoardSpec> = {}): BoardSpec => ({ shape: 'block', dims: [5, 5, 5], mines: 10, mode: 'classic', seed: 1, noGuess: true, ...over });
const start = (s: BoardSpec, first?: number) => {
  const g = new Game(s);
  const f = first ?? g.topo.cells[0]!;
  const l = generate(g.topo, g.spec, f);
  g.place(l.mines, l.proven);
  return { g, f };
};

describe('topology', () => {
  it('counts neighbours: 7 at a corner, 26 inside', () => {
    const t = topology('block', [3, 3, 3]);
    expect(t.neighbors[0]).toHaveLength(7);
    expect(t.neighbors[13]).toHaveLength(26);
  });
  it.each(SHAPES)('%s is non-trivial, symmetric in adjacency and one connected piece', (shape) => {
    for (const n of [5, 6, 7, 9]) {
      const t = topology(shape, [n, n, n]);
      expect(t.cells.length).toBeGreaterThan(n * 3);
      for (const c of t.cells) for (const m of t.neighbors[c]!) expect(t.neighbors[m]).toContain(c);
      const seen = new Set([t.cells[0]!]), q = [t.cells[0]!];
      while (q.length) for (const m of t.neighbors[q.pop()!]!) if (!seen.has(m)) { seen.add(m); q.push(m); }
      expect(seen.size).toBe(t.cells.length);
    }
  });
  it('coords inverts the index', () => {
    const d = [3, 4, 5] as const;
    for (let i = 0; i < 60; i++) { const [x, y, z] = coords(i, d); expect(x + 3 * (y + 4 * z)).toBe(i); }
  });
});

describe('rules', () => {
  it('first cube opens a region on many seeds', () => {
    for (let seed = 0; seed < 60; seed++) {
      const { g, f } = start(spec({ seed }), 62);
      expect(g.values[f]).toBe(0);
      expect(g.open(f).filter((e) => e.t === 'open').length).toBeGreaterThan(1);
    }
  });
  it('numbers equal the mines around them', () => {
    const { g } = start(spec({ seed: 4 }));
    for (const c of g.topo.cells) expect(g.values[c]).toBe(g.topo.neighbors[c]!.filter((n) => g.mines[n]).length);
  });
  it('is deterministic', () => {
    expect(generate(topology('block', [7, 7, 7]), spec({ mines: 33, seed: 9 }), 100)).toEqual(generate(topology('block', [7, 7, 7]), spec({ mines: 33, seed: 9 }), 100));
  });
  it('wins when all safe cubes are open, and stops accepting moves', () => {
    const { g } = start(spec({ seed: 2 }));
    let last;
    for (const c of g.topo.cells) if (!g.mines[c]) { const m = g.open(c); if (m.length) last = m; }
    expect(g.status).toBe('won');
    expect(last!.at(-1)).toEqual({ t: 'won' });
    expect(g.mark(g.topo.cells.find((c) => g.mines[c])!)).toEqual([]);
  });
  it('loses on a mine; rewind restores exactly', () => {
    const { g, f } = start(spec({ seed: 3 }));
    g.open(f);
    const before = g.save();
    const m = g.topo.cells.find((c) => g.mines[c])!;
    expect(g.open(m)).toEqual([{ t: 'boom', i: m, cause: 'opened' }]);
    expect(g.status).toBe('lost');
    expect(g.rewind()).toBe(true);
    expect(g.save()).toEqual(before);
    expect(g.rewind()).toBe(false);
  });
  it('flags toggle, block opening, and count down', () => {
    const { g } = start(spec());
    const m = g.topo.cells.find((c) => g.mines[c])!;
    g.mark(m);
    expect(g.minesLeft).toBe(9);
    expect(g.open(m)).toEqual([]);
    g.mark(m);
    expect(g.minesLeft).toBe(10);
  });
  it('flags survive placement', () => {
    const g = new Game(spec());
    g.mark(5);
    g.place(generate(g.topo, g.spec, 100).mines, true);
    expect(g.state[5]).toBe(FLAGGED);
    expect(g.minesLeft).toBe(9);
  });
  it('chord opens the rest, and punishes a wrong flag', () => {
    let good = 0, bad = 0;
    for (let seed = 0; seed < 40 && (!good || !bad); seed++) {
      const { g, f } = start(spec({ seed, mines: 14 }));
      g.open(f);
      const n = g.topo.cells.find((c) => g.state[c] === OPEN && g.values[c] === 1 && g.hiddenAround(c).length > 2);
      if (n === undefined) continue;
      const h = g.hiddenAround(n), mine = h.find((c) => g.mines[c])!;
      expect(g.chord(n)).toEqual([]);
      const wrong = Game.load(g.save());
      g.mark(mine);
      expect(g.chord(n).length).toBeGreaterThan(1);
      expect(g.status).not.toBe('lost'); good++;
      wrong.mark(h.find((c) => !g.mines[c] && c !== mine)!);
      expect(wrong.chord(n).at(-1)!.t).toBe('boom'); bad++;
    }
    expect(good && bad).toBeTruthy();
  });
  it('the last flag of a number sets off a chain, and only over safe cubes', () => {
    let chains = 0, far = 0;
    for (let seed = 1; seed <= 30; seed++) {
      const g = new Game(spec({ seed, dims: [7, 7, 7], mines: 33 }));
      g.place(generate(g.topo, g.spec, 171).mines, true);
      g.open(171);
      for (const m of g.topo.cells.filter((c) => g.mines[c])) {
        if (g.over) break;
        const flags = g.mark(m).flatMap((e) => (e.t === 'flag' ? [e.i] : []));
        for (const d of g.domino(flags)) { chains++; far = Math.max(far, d.far); expect(d.move.every((e) => e.t === 'open' || e.t === 'won')).toBe(true); }
        // Nothing around this mine is left waiting.
        expect(g.topo.neighbors[m]!.filter((n) => g.canChord(n))).toEqual([]);
      }
    }
    expect(chains).toBeGreaterThan(100);
    expect(far).toBeGreaterThan(3);
  });
  it('a wrong flag can set off a mine, and that ends the chain', () => {
    let lost = 0;
    for (let seed = 1; seed <= 20; seed++) {
      const g = new Game(spec({ seed }));
      g.place(generate(g.topo, g.spec, 62).mines, true);
      g.open(62);
      const wrong = g.topo.cells.find((c) => g.state[c] === HIDDEN && !g.mines[c] && g.topo.neighbors[c]!.some((n) => g.state[n] === OPEN && g.values[n] === 1));
      if (wrong === undefined) continue;
      g.mark(wrong);
      const steps = [...g.domino([wrong])];
      if (g.status !== 'lost') continue;
      lost++;
      expect(steps.at(-1)!.move.at(-1)!.t).toBe('boom');
      expect(g.rewind()).toBe(true);
    }
    expect(lost).toBeGreaterThan(5);
  });

  it('markAll flags forced mines only', () => {
    const { g, f } = start(spec({ seed: 6, mines: 14 }));
    g.open(f);
    for (const c of g.topo.cells) if (g.canMarkAll(c)) { for (const e of g.markAll(c)) if (e.t === 'flag') expect(g.mines[e.i]).toBe(1); }
  });
  it('clamps silly mine counts and still protects the first cube', () => {
    const { g, f } = start(spec({ dims: [2, 2, 2], mines: 99, noGuess: false }));
    expect(g.spec.mines).toBe(maxMines(g.topo));
    expect(g.mines[f]).toBe(0);
    expect(new Game(spec({ mines: 0 })).spec.mines).toBe(1);
  });
  it('save and load round-trips, and rejects junk', () => {
    const { g, f } = start(spec({ seed: 8 }));
    g.open(f); g.mark(g.topo.cells.find((c) => g.state[c] === HIDDEN)!);
    const l = Game.load(JSON.parse(JSON.stringify(g.save())));
    expect([...l.values]).toEqual([...g.values]);
    expect(l.minesLeft).toBe(g.minesLeft);
    expect(l.safeRemaining).toBe(g.safeRemaining);
    expect(() => Game.load({ ...g.save(), state: '9' })).toThrow();
  });
});

describe('sweep', () => {
  it('defusing every mine lowers numbers, stays consistent and wins', () => {
    for (let seed = 0; seed < 30; seed++) {
      const { g, f } = start(spec({ seed, mode: 'sweep', mines: 14 }));
      g.open(f);
      while (g.status === 'playing') {
        const m = g.topo.cells.find((c) => g.mines[c])!;
        expect(g.mark(m)[0]).toMatchObject({ t: 'defuse', i: m });
        for (const c of g.topo.cells) {
          expect(g.values[c]).toBe(g.topo.neighbors[c]!.filter((n) => g.mines[n]).length);
          if (g.state[c] === OPEN && !g.values[c]) expect(g.hiddenAround(c)).toEqual([]);
        }
      }
      expect(g.status).toBe('won');
      expect(g.safeRemaining).toBe(0);
    }
  });
  it('defusing a safe cube loses, and rewind restores mines', () => {
    const { g, f } = start(spec({ mode: 'sweep' }));
    g.open(f);
    const m = g.topo.cells.find((c) => g.mines[c])!;
    g.mark(m);
    const before = g.save();
    const s = g.topo.cells.find((c) => g.state[c] === HIDDEN && !g.mines[c]);
    if (s === undefined) return;
    expect(g.mark(s)).toEqual([{ t: 'boom', i: s, cause: 'misdefused' }]);
    g.rewind();
    expect(g.save()).toEqual(before);
  });
});

describe('solver against brute force', () => {
  it('never claims anything false, and misses nothing on small boards', () => {
    const r = rng(77);
    let claims = 0;
    for (let round = 0; round < 250; round++) {
      const dims = [[3, 2, 2], [3, 3, 1], [4, 2, 2], [2, 2, 3], [3, 3, 2], [5, 3, 1]][round % 6] as [number, number, number];
      const topo = topology('block', dims);
      const n = topo.cells.length, count = 1 + randInt(r, Math.ceil(n / 3));
      const mines = new Uint8Array(n);
      while (mines.reduce((a, b) => a + b, 0) < count) mines[randInt(r, n)] = 1;
      const val = (m: ArrayLike<number>, i: number) => topo.neighbors[i]!.reduce((a, c) => a + m[c]!, 0);
      const known = new Int8Array(n).fill(-1);
      for (const c of topo.cells) if (!mines[c] && r() < 0.45) known[c] = val(mines, c);

      const can = [new Uint8Array(n), new Uint8Array(n)];
      for (let bits = 0; bits < 1 << n; bits++) {
        let ones = 0;
        for (let b = bits; b; b &= b - 1) ones++;
        if (ones !== count) continue;
        const m = Array.from({ length: n }, (_, i) => (bits >> i) & 1);
        if (topo.cells.some((c) => known[c] !== -1 && (m[c] || val(m, c) !== known[c]))) continue;
        m.forEach((v, i) => (can[v]![i] = 1));
      }
      const s = new Solver({ topo, known, minesLeft: count });
      while (s.step());
      for (const c of topo.cells) {
        if (known[c] !== -1) continue;
        const truth = !can[1]![c] ? 1 : !can[0]![c] ? 2 : 0;
        // A 0 whose neighbours are closed cannot occur in play, but the solver reads it as no information.
        if (topo.neighbors[c]!.some((x) => known[x] === 0)) { if (s.mark[c]) expect(s.mark[c]).toBe(truth); continue; }
        if (!topo.cells.some((x) => known[x] === 0)) expect(s.mark[c]).toBe(truth);
        if (s.mark[c]) claims++;
      }
    }
    expect(claims).toBeGreaterThan(200);
  }, 30_000);
});

describe('generator', () => {
  const sizes: [string, Partial<BoardSpec>, number][] = [
    ['easy', { dims: [5, 5, 5], mines: 10 }, 40],
    ['medium', { dims: [7, 7, 7], mines: 33 }, 25],
    ['hard', { dims: [10, 10, 10], mines: 99 }, 10],
  ];
  it.each(sizes)('%s boards are always proven, wherever the first cube is', (name, over, n) => {
    const r = rng(5);
    let worst = 0, tries = 0;
    for (let seed = 0; seed < n; seed++) {
      const s = spec({ ...over, seed });
      const topo = topology(s.shape, s.dims);
      const f = topo.cells[randInt(r, topo.cells.length)]!;
      const t = performance.now();
      const l = generate(topo, s, f);
      worst = Math.max(worst, performance.now() - t);
      tries = Math.max(tries, l.attempts);
      expect(l.proven).toBe(true);
      expect(l.mines).toHaveLength(s.mines);
      const m = new Uint8Array(topo.size);
      l.mines.forEach((i) => (m[i] = 1));
      expect(solve(topo, m, f).solved).toBe(true);
    }
    process.stderr.write(`${name}: worst ${worst.toFixed(0)} ms, ${tries} attempts\n`);
  });
});

describe('hints', () => {
  it('following hints alone wins every proven board in both modes, and never lies', () => {
    const rules = new Set<string>();
    for (const mode of ['classic', 'sweep'] as const)
      for (let seed = 0; seed < 40; seed++) {
        const { g, f } = start(spec({ seed, mode, mines: 15 }));
        expect(g.proven).toBe(true);
        g.open(f);
        for (let k = 0; !g.over && k < 400; k++) {
          const h = hint(g);
          rules.add(h.text.split(' ')[0]!);
          expect(['safe', 'mine']).toContain(h.kind);
          const c = h.cells[0]!;
          if (h.kind === 'safe') { expect(g.mines[c]).toBe(0); g.open(c); } else { expect(g.mines[c]).toBe(1); g.mark(c); }
        }
        expect(g.status).toBe('won');
      }
    expect(rules.size).toBeGreaterThan(1);
  });
  it('spots a wrong flag', () => {
    let found = 0;
    for (let seed = 0; seed < 20; seed++) {
      const { g, f } = start(spec({ seed, mines: 14 }));
      g.open(f);
      const h = hint(g);
      const s = g.topo.cells.find((c) => g.state[c] === HIDDEN && !g.mines[c])!;
      if (h.kind === 'none' || s === undefined) continue;
      g.mark(s);
      let k = 0;
      for (let x = hint(g); k < 200 && !g.over; k++, x = hint(g)) {
        if (x.kind === 'wrong-flag') { expect(x.cells).toContain(s); found++; break; }
        if (x.kind === 'safe') g.open(x.cells[0]!); else if (x.kind === 'mine') g.mark(x.cells[0]!); else break;
      }
    }
    expect(found).toBeGreaterThan(0);
  });
});
