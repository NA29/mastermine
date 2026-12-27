import { describe, expect, it } from 'vitest';
import { addUp } from '../../src/app/log';
import { EMPTY_LOG, cleanLog, isBlockKey, type Entry, type Log } from '../../src/app/store';
import { REWARDS, earned, newly } from '../../src/app/unlocks';
import { cleanName, decode, encode, type Challenge } from '../../src/core/challenge';
import { FLAGGED, Game, HIDDEN, type BoardSpec } from '../../src/core/game';
import { generate } from '../../src/core/generator';
import { explain, hint } from '../../src/core/hint';
import { MISSIONS, daily, levelSpec } from '../../src/core/levels';
import { ACTS, MAX_STEPS, apply, isStep, rating, replay, type Act, type Step } from '../../src/core/replay';
import { hash, randInt, rng } from '../../src/core/rng';
import { SHAPES, topology } from '../../src/core/topology';
import { BOARD_VERSION } from '../../src/core/version';
import de from '../../src/i18n/de';
import en from '../../src/i18n/en';
import es from '../../src/i18n/es';
import fr from '../../src/i18n/fr';
import pt from '../../src/i18n/pt';
import { fill } from '../../src/i18n';
import { CUBES, THEMES } from '../../src/render/themes';
import { publicName } from '../../server/names';

const lay = (spec: BoardSpec, start: number) => generate(topology(spec.shape, spec.dims), spec, start).mines;

/** Play a board on hints alone, writing the moves down. slip: make this many mistakes and take them back. */
function play(spec: BoardSpec, start: number, slip = 0) {
  const g = new Game(spec), mines = lay(spec, start), steps: Step[] = [];
  let t = 0;
  const does = (act: Act, cell: number) => { const m = apply(g, act, cell); expect(m.length).toBeGreaterThan(0); steps.push([t, ACTS.indexOf(act), cell]); t += 400; };
  g.place(mines, true);
  does('open', start);
  while (!g.over) {
    if (slip-- > 0) {
      does(spec.mode === 'sweep' ? 'mark' : 'open', g.topo.cells.find((c) => g.state[c] === HIDDEN && !!g.mines[c] === (spec.mode === 'classic'))!);
      expect(g.rewind()).toBe(true);
      steps.push([t, ACTS.indexOf('rewind'), -1]);
      continue;
    }
    const h = hint(g);
    does(h.kind === 'mine' ? 'mark' : 'open', h.cells[0]!);
  }
  return { mines, steps, g };
}

describe('the same seed gives the same board everywhere', () => {
  // If this fails, a change moved mines: old links, saved dailies and running leaderboards no longer fit.
  // Raise BOARD_VERSION, then put the new numbers here. Easy, medium and hard may also change because the number of
  // mines was changed on purpose. Links and replays carry that number, so then the version can stay.
  it('boards of this version have not changed', () => {
    const sum = (specs: [BoardSpec, number][]) => hash(specs.map(([s, c]) => lay(s, c).join()).join(';'));
    const level = (l: 'easy' | 'medium' | 'hard') => sum(SHAPES.flatMap((s) => (['classic', 'sweep'] as const).map((m, k): [BoardSpec, number] => { const x = levelSpec(l, s, m, 77 + k, true); return [x, topology(s, x.dims).cells[9]!]; })));
    expect({
      v: BOARD_VERSION, easy: level('easy'), medium: level('medium'), hard: level('hard'),
      missions: sum(MISSIONS.map((m) => [m.spec, topology(m.spec.shape, m.spec.dims).cells[5]!])),
      dailies: sum(Array.from({ length: 21 }, (_, k) => { const d = daily(`2027-03-${String(k + 1).padStart(2, '0')}`); return [d.spec, d.start]; })),
    }).toMatchInlineSnapshot(`
      {
        "dailies": 2833555890,
        "easy": 1009552147,
        "hard": 2752770607,
        "medium": 2271203263,
        "missions": 4075917531,
        "v": 1,
      }
    `);
  });
});

describe('replay', () => {
  it.each(['classic', 'sweep'] as const)('agrees with the game that was played (%s)', (mode) => {
    for (const shape of ['block', 'sphere', 'cross'] as const) {
      const spec = levelSpec('easy', shape, mode, 5, true), start = topology(shape, spec.dims).cells[20]!;
      const { mines, steps, g } = play(spec, start);
      expect(g.status).toBe('won');
      expect(replay(spec, mines, start, steps)).toEqual({ won: true, clean: true, ms: steps.at(-1)![0], moves: steps.length, progress: 1 });
      const slipped = play(spec, start, 2);
      expect(replay(spec, mines, start, slipped.steps)).toMatchObject({ won: true, clean: false });
    }
  });
  it('refuses what could not have happened', () => {
    const spec = levelSpec('easy', 'block', 'classic', 5, true), { mines, steps } = play(spec, 0);
    const bad = (s: Step[], start = 0) => replay(spec, mines, start, s);
    expect(bad([steps[0]!, [-5 as number, 0, 99], ...steps.slice(1)])).toBeNull();
    expect(bad([...steps].reverse())).toBeNull();
    expect(bad([...steps, steps.at(-1)!])).toBeNull();
    expect(bad([[0, 0, 50], ...steps.slice(1)])).toBeNull();
    expect(bad(steps, mines[0]!)).toBeNull();
    expect(bad(steps.slice(0, -1))).toMatchObject({ won: false });
    expect(bad([steps[0]!, [10, ACTS.indexOf('rewind'), -1]])).toBeNull();
    expect(bad([...steps.slice(0, 2), [9e6, ACTS.indexOf('hint'), -1]])).toMatchObject({ clean: false, won: false });
    for (const s of [null, [], [1, 2], [1.5, 0, 0], [0, 9, 0], [0, 0, -2], ['0', 0, 0], [0, 0, 0, 0], [-1, 0, 0]]) expect(isStep(s), JSON.stringify(s)).toBe(false);
  });
  it('flags set before the first cube count', () => {
    const spec = levelSpec('easy', 'block', 'classic', 5, true), { mines, steps } = play(spec, 0);
    const early = [...new Set(mines)].slice(0, 2);
    const s: Step[] = [...early.map((m): Step => [0, 1, m]), ...steps.filter(([, a, c]) => a !== 1 || !early.includes(c))];
    expect(replay(spec, mines, 0, s)).toMatchObject({ won: true });
  });
  it('checks the longest game the server accepts in good time', () => {
    const spec = levelSpec('hard', 'block', 'classic', 5, true), mines = lay(spec, 0), g = new Game(spec);
    g.place(mines, true); g.open(0);
    const c = g.topo.cells.find((x) => g.state[x] === HIDDEN)!;
    const steps: Step[] = [[0, 0, 0], ...Array.from({ length: MAX_STEPS - 1 }, (_, k): Step => [k, 1, c])];
    const t = performance.now();
    expect(replay(spec, mines, 0, steps)).toMatchObject({ won: false });
    expect(performance.now() - t).toBeLessThan(500);
  });
});

describe('board rating', () => {
  it('is the number of clicks a perfect player without flags needs', () => {
    for (let seed = 0; seed < 30; seed++) {
      const spec = levelSpec('easy', SHAPES[seed % SHAPES.length]!, 'classic', seed, true), topo = topology(spec.shape, spec.dims), mines = lay(spec, topo.cells[3]!);
      const g = new Game(spec);
      g.place(mines, true);
      let clicks = 0;
      const zero = (c: number) => !g.mines[c] && !g.values[c];
      for (const pass of [zero, (c: number) => !g.mines[c]]) for (const c of topo.cells) if (pass(c) && g.state[c] === HIDDEN) { g.open(c); clicks++; }
      expect(g.status).toBe('won');
      expect(rating(topo, mines, 'classic')).toBe(clicks);
    }
  });
  it('in Defuse is never more than taking out every mine', () => {
    for (let seed = 0; seed < 25; seed++) {
      const spec = levelSpec('easy', SHAPES[seed % SHAPES.length]!, 'sweep', seed, true), topo = topology(spec.shape, spec.dims), mines = lay(spec, topo.cells[3]!);
      const n = rating(topo, mines, 'sweep');
      expect(n).toBeGreaterThan(0);
      expect(n).toBeLessThanOrEqual(Math.min(mines.length + 1, rating(topo, mines, 'classic')));
    }
  });
});

describe('could I have known?', () => {
  it.each(['classic', 'sweep'] as const)('never says anything false (%s)', (mode) => {
    const r = rng(42);
    const said = new Set<string>();
    for (let n = 0; n < 120; n++) {
      const spec = levelSpec(n % 3 ? 'easy' : 'medium', SHAPES[n % SHAPES.length]!, mode, n, true), topo = topology(spec.shape, spec.dims), start = topo.cells[randInt(r, topo.cells.length)]!;
      const g = new Game(spec);
      g.place(lay(spec, start), true);
      g.open(start);
      for (let k = randInt(r, 25); k > 0 && !g.over; k--) { const h = hint(g); if (h.kind === 'mine') g.mark(h.cells[0]!); else g.open(h.cells[0]!); }
      if (g.over) continue;
      const slips = topo.cells.filter((c) => g.state[c] === HIDDEN && !!g.mines[c] === (mode === 'classic'));
      const cell = slips[randInt(r, slips.length)]!, before = g.state.join('');
      const h = explain(g, cell);
      expect(g.state.join('')).toBe(before);
      // Boards never need a guess, so there is always something to point at.
      expect(h.kind).not.toBe('none');
      for (const c of h.cells) expect(!!g.mines[c], h.text).toBe(h.kind === 'mine');
      for (const c of h.because) expect(g.state[c]).toBe(1);
      const yes = h.text.startsWith('Yes');
      said.add(yes ? (h.text.includes('more than one step') ? 'later' : 'yes') : 'other');
      if (yes) expect(h.text).toContain(mode === 'classic' ? 'had to be a mine' : 'had to be safe');
      expect(h.text).not.toMatch(/undefined|NaN|[{}|]/);
    }
    expect([...said].sort()).toEqual(['later', 'other', 'yes']);
  });
  it('blames the flag when a number was opened around a wrong one', () => {
    let found = 0;
    for (let seed = 0; seed < 40 && !found; seed++) {
      const spec = levelSpec('easy', 'block', 'classic', seed, true), g = new Game(spec);
      g.place(lay(spec, 0), true);
      g.open(0);
      for (const n of g.topo.cells) {
        if (g.state[n] !== 1 || g.values[n] !== 1) continue;
        const wrong = g.hiddenAround(n).find((c) => !g.mines[c]);
        if (wrong === undefined || !g.hiddenAround(n).some((c) => g.mines[c])) continue;
        g.mark(wrong);
        if (!g.canChord(n)) { g.mark(wrong); continue; }
        const h = explain(g, g.hiddenAround(n).find((c) => g.mines[c])!, n);
        if (h.text.startsWith('Yes. You opened around')) found++;
        expect(g.state[wrong]).toBe(FLAGGED);
        g.mark(wrong);
        break;
      }
    }
    expect(found).toBe(1);
  });
});

describe('challenge links', () => {
  const c: Challenge = { spec: { ...levelSpec('medium', 'sphere', 'sweep', 4294967295, true), dims: [7, 7, 7] }, start: 171, seconds: 102.4, name: 'Zoë' };
  it('survive the trip', () => {
    expect(decode(encode(c))).toEqual(c);
    expect(encode(c)).toMatch(/^[\w~%.-]+$/);
    for (const m of MISSIONS) { const x = { spec: m.spec, start: topology(m.spec.shape, m.spec.dims).cells[0]!, seconds: 59.9, name: '' }; expect(decode(encode(x))).toEqual(x); }
  });
  it('refuse anything odd', () => {
    const parts = encode(c).split('~'), swap = (k: number, v: string) => decode(parts.map((p, j) => (j === k ? v : p)).join('~'));
    expect(swap(0, '999')).toBe('old');
    for (const [k, v] of [[0, 'x'], [1, '99'], [1, '-1'], [2, '7-7'], [2, '1-7-7'], [2, '16-16-16'], [2, '7-7-x'], [3, '0'], [3, '9999'], [3, '2.5'], [4, 'z'], [5, '2'], [6, ''], [6, '-1'], [7, '0'], [7, 'zzzz'], [8, '0'], [8, '-5']] as const) expect(swap(k, v), `${k} ${v}`).toBeNull();
    for (const s of ['', '~', '<script>', parts.slice(0, 9).join('~'), encode(c) + '~']) expect(decode(s)).toBeNull();
    expect(swap(9, '%E0%A4%A')).toMatchObject({ name: '' });
    expect(swap(9, encodeURIComponent('<b>Al</b>\u202e  \n Bo'))).toMatchObject({ name: 'bAlb Bo' });
  });
  it('names are short, plain and decent', () => {
    expect(cleanName('  Ana   María  ')).toBe('Ana María');
    expect([...cleanName('x'.repeat(99))]).toHaveLength(16);
    expect(cleanName(7)).toBe('');
    expect(publicName('Hitler88')).toBeNull();
    expect(publicName('F.u_c k')).toBeNull();
    for (const ok of ['Computer', 'Penistone', 'Scunthorpe', 'Nigel', 'Đorđe', '山田']) expect(publicName(ok)).toBe(ok);
  });
});

describe('several devices', () => {
  const e = (x: Partial<Entry>): Entry => ({ played: 1, won: 1, best: null, streak: 0, bestStreak: 0, ...x });
  const a: Log = { ...EMPTY_LOG, seconds: 10, cubes: 5, mines: 2, stars: { 1: 2 }, dailies: { d1: { time: 50, clean: false }, d2: { time: 9, clean: true } }, entries: { 'easy block classic': e({ played: 3, best: 40, streak: 2, bestStreak: 4, at: 5, thrift: 0.5, pace: Array(20).fill(1) }), daily: e({}) } };
  const b: Log = { ...EMPTY_LOG, seconds: 7, stars: { 1: 1, 3: 3 }, dailies: { d1: { time: 60, clean: true } }, entries: { 'easy block classic': e({ played: 4, best: 30, streak: 1, bestStreak: 1, at: 9, thrift: 0.4 }) } };
  it('add up, whatever the order', () => {
    const x = addUp([a, b]);
    expect(addUp([b, a])).toEqual(x);
    expect(x).toMatchObject({ seconds: 17, cubes: 5, stars: { 1: 2, 3: 3 }, dailies: { d1: { time: 60, clean: true }, d2: { time: 9 } } });
    expect(x.entries['easy block classic']).toMatchObject({ played: 7, won: 2, best: 30, streak: 1, bestStreak: 4, thrift: 0.5, at: 9 });
    // The pace belongs to the best time, so the slower one's is no use.
    expect(x.entries['easy block classic']!.pace).toBeUndefined();
    expect(a.entries['easy block classic']!.played).toBe(3);
  });
  it('a damaged log from elsewhere does no harm', () => {
    for (const v of [null, 5, [], { entries: { x: 1 }, stars: { a: 'b' }, dailies: 3 }, { entries: { __proto__: { played: 1 } } }]) expect(addUp([a, cleanLog(v)]).seconds).toBe(10);
    expect(cleanLog({ entries: { k: { ...e({}), evil: 'x', pace: [1], speed: 'fast' } } }).entries.k).toEqual(e({}));
  });
  it('knows its own block names', () => {
    for (const k of ['easy block classic', 'hard arch sweep', 'custom block 6x6x6 22 classic', 'easy block classic strict', 'custom block 6x6x6 22 sweep strict']) expect(isBlockKey(k)).toBe(true);
    for (const k of ['x', 'demo', 'easy nope classic', 'daily', 'custom block classic', 'easy block strict', 'easy block classic strict strict', null]) expect(isBlockKey(k)).toBe(false);
  });
});

describe('unlocks', () => {
  const won = (key: string, x: Partial<Entry> = {}): Log => ({ ...structuredClone(EMPTY_LOG), entries: { [key]: { played: 9, won: 4, best: null, streak: 0, bestStreak: 0, ...x } } });
  it('every reward names something real, and what was free stays free', () => {
    for (const { id } of REWARDS) { const [k, v] = id.split(':'); expect(k === 'theme' ? Object.keys(THEMES) : CUBES).toContain(v); }
    for (const id of ['theme:auto', 'theme:classic', 'theme:night', 'theme:hazard', 'theme:felt', 'cubes:keys']) expect(earned(id, EMPTY_LOG)).toBe(true);
    for (const { id } of REWARDS) expect(earned(id, EMPTY_LOG)).toBe(false);
  });
  it('are announced once, when they are earned', () => {
    expect(newly(won('easy block classic'), won('easy block classic', { won: 5 }))).toEqual(['cubes:crate']);
    expect(newly(won('easy block classic', { won: 5 }), won('easy block classic', { won: 6 }))).toEqual([]);
    expect(newly(won('hard block classic'), won('hard block classic', { best: 300 }))).toEqual(['theme:radar']);
  });
});

describe('languages', () => {
  const holes = (s: string) => [...new Set([...s.matchAll(/\{(\w+)/g)].map((m) => m[1]))].sort();
  it.each(Object.entries({ fr, es, de, pt }))('%s says everything English says', (l, pack) => {
    expect(Object.keys(pack).sort()).toEqual(Object.keys(en).sort());
    for (const [k, s] of Object.entries(pack)) {
      const src = en[k as keyof typeof en];
      // Some languages need the number twice or the name in another form, but none may lose or invent a value.
      const need = holes(src).filter((h) => !['level', 'lev', 'low', 'shape'].includes(h) || !k.startsWith('board'));
      expect(holes(s).filter((h) => !['level', 'lev', 'low', 'shape'].includes(h) || !k.startsWith('board')), k).toEqual(need);
      expect((s.match(/\*/g) ?? []).length, k).toBe((src.match(/\*/g) ?? []).length);
      expect(s, k).not.toMatch(/^\s|\s$|—|–| {2}/);
      const one = new Intl.PluralRules(l);
      for (const n of [1, 2, 7]) expect(fill(s, { n, of: 9, a: n, b: 3, k: n, m: n, c: 4, x: 1, y: 2, z: 3, v: 5, id: 1, time: '1:00', name: 'A', tool: 'T', day: 'D', shape: 'S', low: 's', level: 'L', lev: 'l', dims: '5', why: 'W', to: 1 }, one), k).not.toMatch(/[{}|#]|undefined/);
    }
  });
});
