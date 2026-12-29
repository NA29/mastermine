import { WORDS } from '../words';
import type { Level, Stats } from './wire';

/* Every number on the owner's page is worked out here, away from the drawing, so it can be tested. */

/** On 27 December 2026 "first" began to be counted only after most visits, so that day says nothing about it. */
export const FIRST_SINCE = '2026-12-28';

/** Time played began to be counted during this day. The first whole one is the next. */
export const TIME_FROM = '2026-12-29';

/** n out of `of`. Null when there is nothing to divide by yet, which is not the same as zero. */
export interface Share { n: number; of: number }
export interface Bar { label: string; n: number }
export interface Day { day: string; fresh: number; back: number }
export interface Ends { level: Level; started: number; won: number; lost: number; left: number }
/** One tenth of the block: how many games were lost or left there. */
export interface Tenth { lost: number; left: number }

export interface Figures {
  today: { visits: number; started: number };
  visits: number;
  started: number;
  /** The same for the period before, or null when counting began less than two periods ago. */
  before: { visits: number; started: number } | null;
  /** Seconds played, and in the period before. That one is null when it was not all counted. */
  time: number;
  timeBefore: number | null;
  /** Seconds per visit, and out of how many, on whole days since time is counted. A visit is one browser on one day. */
  each: { seconds: number; visits: number } | null;
  /** Visits from browsers seen on an earlier day, of all visits after the very first day. Visits, not people. */
  returned: Share | null;
  /** New visitors who began a game on the day they came, from FIRST_SINCE on. */
  played: Share | null;
  /** Won, of games won or lost. */
  won: Share | null;
  broke: { graphics: number; crash: number };
  /** One per day, oldest first, without the empty days before counting began, but never fewer than 7 (or `days`). */
  daily: Day[];
  /** Busiest first, at most 10, the rest together as "Other" at the end. */
  from: Bar[];
  /** Busiest first, no zeros, from FIRST_SINCE on. */
  first: Bar[];
  device: { touch: number; desk: number };
  /** In a fixed order, only games that were played. */
  ends: Ends[];
  /** Ten entries. Without a level: all games together. */
  tenths(level?: Level): Tenth[];
}

/** How the game itself calls them, in the order they are shown. */
export const NAMES: Record<Level, string> = {
  tutorial: WORDS.firstLesson, easy: WORDS.easy, medium: WORDS.medium, hard: WORDS.hard, custom: WORDS.custom,
  mission: WORDS.missions, daily: WORDS.daily, challenge: WORDS.challengeRun, race: WORDS.race,
};
const LEVELS = Object.keys(NAMES) as Level[];
const ORIGINS = new Map([['direct', 'Direct'], ['friend', 'Game link']]);
const SITES = 10, WEEK = 7;

/** The day `n` days after this one, or before it. */
export const later = (day: string, n: number) => new Date(Date.parse(day) + n * 86_400_000).toISOString().slice(0, 10);
const share = (n: number, of: number): Share | null => (of > 0 ? { n: Math.min(n, of), of } : null);
const busiest = (bars: Bar[]) => bars.filter((b) => b.n > 0).sort((a, b) => b.n - a.n || a.label.localeCompare(b.label, 'en'));

export function figures(s: Stats): Figures {
  const { today, first } = s, start = later(today, 1 - s.days), earlier = later(start, -s.days);
  const now = s.rows.filter((r) => r.day >= start && r.day <= today), then = s.rows.filter((r) => r.day >= earlier && r.day < start);
  /** Adds up one kind of count, where a detail, a level or a first day can be asked for. */
  const sum = (what: string, { rows = now, level, detail, since = '' }: { rows?: Stats['rows']; level?: string; detail?: string; since?: string } = {}) =>
    rows.reduce((n, r) => n + (r.what === what && r.day >= since && (level === undefined || r.level === level) && (detail === undefined || r.detail === detail) ? r.n : 0), 0);
  const totals = (rows: Stats['rows']) => ({ visits: sum('visit', { rows }), started: sum('start', { rows }) });
  const { visits, started } = totals(now), won = sum('won');

  const tally = new Map<string, number>();
  for (const { what, level, detail, n } of now) { const k = `${what} ${level} ${detail}`; tally.set(k, (tally.get(k) ?? 0) + n); }
  const at = (what: string, level: Level, tenth: number) => tally.get(`${what} ${level} ${tenth}`) ?? 0;
  // Somebody who left and came back did not leave. Totals cannot tell whose game was picked up again, so one left before this
  // period can hide one left in it. Never fewer than none.
  const stops = new Map(LEVELS.map((level) => [level, Array.from({ length: 10 }, (_, k): Tenth => (
    { lost: at('lost', level, k), left: Math.max(0, at('left', level, k) - at('back', level, k)) }))]));
  const tenths = (level?: Level): Tenth[] => Array.from({ length: 10 }, (_, k) =>
    (level ? [level] : LEVELS).reduce((t, l) => { const x = stops.get(l)![k]!; return { lost: t.lost + x.lost, left: t.left + x.left }; }, { lost: 0, left: 0 }));

  const shown = first && first > start ? first : start, least = later(today, 1 - Math.min(WEEK, s.days)), daily: Day[] = [];
  for (let day = first && shown < least ? shown : least; day <= today; day = later(day, 1)) daily.push({ day, fresh: 0, back: 0 });
  const byDay = new Map(daily.map((d) => [d.day, d]));
  for (const r of now) { const d = r.what === 'visit' && byDay.get(r.day); if (d) d[r.detail === 'back' ? 'back' : 'fresh'] += r.n; }

  const origins = new Map<string, number>();
  for (const r of now) if (r.what === 'from' && r.detail !== 'other') origins.set(r.detail, (origins.get(r.detail) ?? 0) + r.n);
  const named = busiest([...origins].map(([k, n]) => ({ label: ORIGINS.get(k) ?? k, n }))), from = named.slice(0, SITES);
  // What was sent as "other", the sites below the first ten, and visits that came with no origin at all.
  const rest = Math.max(sum('from'), visits) - from.reduce((n, b) => n + b.n, 0);
  if (rest > 0) from.push({ label: 'Other', n: rest });

  const second = first && later(first, 1), whole = later(TIME_FROM, 1), timed = sum('visit', { since: whole });
  return {
    today: totals(now.filter((r) => r.day === today)),
    visits, started,
    before: first && earlier >= first ? totals(then) : null,
    time: sum('time'),
    timeBefore: first && earlier >= first && earlier >= whole ? sum('time', { rows: then }) : null,
    each: timed ? { seconds: sum('time', { since: whole }) / timed, visits: timed } : null,
    returned: second ? share(sum('visit', { detail: 'back', since: second }), sum('visit', { since: second })) : null,
    played: share(sum('first', { since: FIRST_SINCE }), sum('visit', { detail: 'new', since: FIRST_SINCE })),
    won: share(won, won + sum('lost')),
    broke: { graphics: sum('broke', { detail: 'graphics' }), crash: sum('broke', { detail: 'crash' }) },
    daily, from,
    first: busiest(LEVELS.map((level) => ({ label: NAMES[level], n: sum('first', { level, since: FIRST_SINCE }) }))),
    device: { touch: sum('device', { detail: 'touch' }), desk: sum('device', { detail: 'desk' }) },
    ends: LEVELS.map((level) => ({ level, started: sum('start', { level }), won: sum('won', { level }), lost: sum('lost', { level }), left: stops.get(level)!.reduce((n, t) => n + t.left, 0) }))
      .filter((e) => e.started + e.won + e.lost + e.left > 0),
    tenths,
  };
}
