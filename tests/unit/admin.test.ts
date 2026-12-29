import { describe, expect, it } from 'vitest';
import { NAMES, figures, later } from '../../src/admin/figures';
import { scale, weeks } from '../../src/admin/charts';
import { long, percent } from '../../src/admin/say';
import type { Count, Stats } from '../../src/admin/wire';
import { COUNT_LEVELS } from '../../src/online/wire';

/** "2026-12-27 visit - new 22", one per line. */
const rows = (text: string): Count[] => text.trim().split('\n').map((l) => { const [day, what, level, detail, n] = l.trim().split(' ') as [string, string, string, string, string]; return { day, what, level, detail, n: +n }; });
const stats = (today: string, first: string | null, days: number, text = ''): Stats => ({ today, first, days, rows: text ? rows(text) : [] });
const days = (s: Stats) => figures(s).daily.map((d) => d.day);

describe('the first day', () => {
  // 22 visits. Nine easy games: 3 won, 2 lost, 4 left of which 1 was taken up again. One lesson, left halfway.
  const day = (n: number) => figures(stats('2026-12-27', '2026-12-27', n, `
    2026-12-27 visit - new 20
    2026-12-27 visit - back 2
    2026-12-27 device - touch 15
    2026-12-27 device - desk 7
    2026-12-27 from - direct 12
    2026-12-27 from - reddit.com 4
    2026-12-27 from - friend 1
    2026-12-27 start easy - 9
    2026-12-27 won easy - 3
    2026-12-27 lost easy 8 2
    2026-12-27 left easy 0 3
    2026-12-27 left easy 8 1
    2026-12-27 back easy 0 1
    2026-12-27 start tutorial - 1
    2026-12-27 left tutorial 5 1
    2026-12-27 first easy - 3
    2026-12-27 broke - graphics 2
    2026-12-27 broke - crash 1`));
  const f = day(7);

  it('adds up', () => {
    expect([f.visits, f.started, f.today]).toEqual([22, 10, { visits: 22, started: 10 }]);
    expect(f.won).toEqual({ n: 3, of: 5 });
    expect(f.broke).toEqual({ graphics: 2, crash: 1 });
    expect(f.device).toEqual({ touch: 15, desk: 7 });
    // Counted for a part of that day only.
    expect(f.first).toEqual([]);
  });
  it('knows what it cannot know yet', () => {
    expect([f.before, f.returned, f.played]).toEqual([null, null, null]);
    expect(day(1).before).toBeNull();
  });
  it('shows a week, or the one day asked for', () => {
    expect(f.daily.map((d) => d.day)).toEqual(['2026-12-21', '2026-12-22', '2026-12-23', '2026-12-24', '2026-12-25', '2026-12-26', '2026-12-27']);
    expect(f.daily.at(-1)).toEqual({ day: '2026-12-27', fresh: 20, back: 2 });
    expect(f.daily.slice(0, 6).every((d) => d.fresh + d.back === 0)).toBe(true);
    expect(day(28).daily).toEqual(f.daily);
    expect(day(365).daily).toEqual(f.daily);
    expect(day(1).daily).toEqual([{ day: '2026-12-27', fresh: 20, back: 2 }]);
  });
  it('puts visits that did not say where they come from under Other', () => {
    expect(f.from).toEqual([{ label: 'Direct', n: 12 }, { label: 'reddit.com', n: 4 }, { label: 'Game link', n: 1 }, { label: 'Other', n: 5 }]);
  });
  it('does not call a game left that was taken up again', () => {
    expect(f.ends).toEqual([{ level: 'tutorial', started: 1, won: 0, lost: 0, left: 1 }, { level: 'easy', started: 9, won: 3, lost: 2, left: 3 }]);
    expect(f.tenths('easy').map((t) => [t.lost, t.left])).toEqual([[0, 2], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [2, 1], [0, 0]]);
    expect(f.tenths().map((t) => t.lost + t.left)).toEqual([2, 0, 0, 0, 0, 1, 0, 0, 3, 0]);
    expect(f.tenths('race')).toEqual(Array(10).fill({ lost: 0, left: 0 }));
  });
});

describe('nothing counted', () => {
  it('is not zero percent', () => {
    const f = figures(stats('2027-01-05', null, 28));
    expect(f).toMatchObject({ visits: 0, started: 0, today: { visits: 0, started: 0 }, before: null, returned: null, played: null, won: null, broke: { graphics: 0, crash: 0 }, from: [], first: [], ends: [], device: { touch: 0, desk: 0 } });
    expect(f.daily).toHaveLength(7);
    expect(f.tenths()).toEqual(Array(10).fill({ lost: 0, left: 0 }));
    expect(days(stats('2027-01-05', null, 1))).toEqual(['2027-01-05']);
  });
});

describe('periods', () => {
  // Three days asked for, 3 to 5 January. The three before are 31 December to 2 January.
  const text = `
    2026-12-30 visit - new 1000
    2026-12-31 visit - new 5
    2027-01-02 visit - back 6
    2027-01-02 start easy - 4
    2027-01-02 left easy 3 9
    2027-01-03 visit - new 10
    2027-01-03 visit - back 1
    2027-01-03 first easy - 4
    2027-01-04 visit - back 3
    2027-01-05 visit - new 2
    2027-01-05 visit - back 4
    2027-01-05 first daily - 1
    2027-01-05 start daily - 7
    2027-01-05 back easy 3 1
    2027-01-05 lost daily 9 2`;
  it('compares with as many days before, and with nothing older', () => {
    const f = figures(stats('2027-01-05', '2026-12-27', 3, text));
    expect(f).toMatchObject({ visits: 20, started: 7, before: { visits: 11, started: 4 }, today: { visits: 6, started: 7 } });
    expect(f.returned).toEqual({ n: 8, of: 20 });
    expect(f.played).toEqual({ n: 5, of: 12 });
    expect(f.won).toEqual({ n: 0, of: 2 });
    expect(f.daily).toEqual([{ day: '2027-01-03', fresh: 10, back: 1 }, { day: '2027-01-04', fresh: 0, back: 3 }, { day: '2027-01-05', fresh: 2, back: 4 }]);
    // The game taken up again was left in the period before: that is not minus one here.
    expect(f.ends).toEqual([{ level: 'daily', started: 7, won: 0, lost: 2, left: 0 }]);
  });
  it('compares only with days that were all counted', () => {
    expect(figures(stats('2027-01-05', '2026-12-31', 3, text)).before).not.toBeNull();
    expect(figures(stats('2027-01-05', '2027-01-01', 3, text)).before).toBeNull();
  });
  it('asks who came back only of days when that was possible', () => {
    // Counting began on the 3rd, so its 11 visits, one of them oddly not new, are left out: 7 of 9.
    expect(figures(stats('2027-01-05', '2027-01-03', 3, text)).returned).toEqual({ n: 7, of: 9 });
    expect(figures(stats('2027-01-05', '2027-01-05', 1, text)).returned).toBeNull();
  });
  it('leaves the day out on which first games were not counted yet', () => {
    const f = figures(stats('2026-12-28', '2026-12-27', 7, `
      2026-12-27 visit - new 20
      2026-12-27 first easy - 3
      2026-12-28 visit - new 8
      2026-12-28 first easy - 5
      2026-12-28 first tutorial - 5`));
    // Somebody can start a game before the visit itself is noted. Never more than all of them.
    expect(f.played).toEqual({ n: 8, of: 8 });
    expect(f.first).toEqual([{ label: 'Easy', n: 5 }, { label: 'First lesson', n: 5 }]);
  });
  it('leaves out the empty days before counting began, across years and leap days', () => {
    const since = days(stats('2027-01-05', '2026-12-27', 28));
    expect([since.length, since[0], since.at(-1)]).toEqual([10, '2026-12-27', '2027-01-05']);
    expect(days(stats('2027-01-05', '2026-12-30', 28))).toHaveLength(7);
    const year = days(stats('2028-03-01', '2026-12-27', 365));
    expect([year.length, new Set(year).size, year[0], year.at(-2)]).toEqual([365, 365, '2027-03-03', '2028-02-29']);
  });
});

describe('time played', () => {
  const text = `
    2026-12-29 visit - new 50
    2026-12-29 time easy - 600
    2026-12-30 visit - new 4
    2026-12-30 time easy - 900
    2026-12-30 time daily - 300
    2026-12-31 visit - back 2
    2026-12-31 time race - 600`;
  it('adds up, and is shared out over whole days only', () => {
    expect(figures(stats('2026-12-31', '2026-12-27', 7, text))).toMatchObject({ time: 2400, timeBefore: null, each: { seconds: 300, visits: 6 } });
    expect(figures(stats('2026-12-29', '2026-12-27', 1, text))).toMatchObject({ time: 600, timeBefore: null, each: null });
  });
  it('is compared only with days on which all of it was counted', () => {
    expect(figures(stats('2026-12-30', '2026-12-27', 1, text)).timeBefore).toBeNull();
    expect(figures(stats('2026-12-31', '2026-12-27', 1, text)).timeBefore).toBe(1200);
  });
  it('is written in one unit', () => {
    expect([0, 45, 59.7, 270, 720, 3599, 5400, 115_200].map(long).map((s) => s.replace('\u00a0', ' '))).toEqual(['0 s', '45 s', '1 min', '4.5 min', '12 min', '1 h', '1.5 h', '32 h']);
  });
});

describe('a busy year', () => {
  const from = Array.from({ length: 14 }, (_, k) => `2027-06-01 from - site${k}.com ${100 - k}`).join('\n');
  const f = figures(stats('2027-06-01', '2026-12-27', 90, `2027-06-01 visit - new 1500\n${from}\n2027-06-01 from - other 20\n2027-05-31 from - site9.com 50`));
  it('names the ten busiest sites', () => {
    expect(f.from.map((b) => b.label)).toEqual(['site9.com', ...Array.from({ length: 9 }, (_, k) => `site${k}.com`), 'Other']);
    expect(f.from[0]!.n).toBe(141);
    // All 1500 visits have a place.
    expect(f.from.reduce((n, b) => n + b.n, 0)).toBe(1500);
  });
});

it('calls the games what the game calls them', () => {
  expect(Object.keys(NAMES).sort()).toEqual([...COUNT_LEVELS].sort());
  expect(NAMES).toMatchObject({ tutorial: 'First lesson', easy: 'Easy', mission: 'Missions', daily: 'Daily', challenge: 'Challenge', race: 'Race' });
  expect(later('2026-12-31', 1)).toBe('2027-01-01');
});

describe('the charts', () => {
  it('use whole numbers, few lines, and reach the top', () => {
    for (const most of [0, 1, 3, 4, 5, 22, 99, 101, 8765]) {
      const lines = scale(most);
      expect(lines[0]).toBe(0);
      expect(lines.at(-1)).toBeGreaterThanOrEqual(Math.max(1, most));
      expect(lines.length).toBeLessThanOrEqual(5 + 1);
      expect(lines.every(Number.isInteger)).toBe(true);
    }
  });
  it('add days up to weeks that begin on Monday', () => {
    // 27 December 2026 is a Sunday.
    const days = Array.from({ length: 9 }, (_, k) => ({ day: later('2026-12-27', k), fresh: 1, back: 2 }));
    expect(weeks(days)).toEqual([{ day: '2026-12-21', fresh: 1, back: 2, days: 1 }, { day: '2026-12-28', fresh: 7, back: 14, days: 7 }, { day: '2027-01-04', fresh: 1, back: 2, days: 1 }]);
  });
  it('never round to none or all', () => {
    expect([percent(0, 9), percent(1, 900), percent(24, 51), percent(899, 900), percent(9, 9)]).toEqual(['0%', 'under 1%', '47%', '99%', '100%']);
  });
});
