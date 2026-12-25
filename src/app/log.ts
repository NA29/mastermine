import { EMPTY_LOG, type Entry, type Log } from './store';

const later = <T extends { at?: number }>(a: T, b: T) => ((b.at ?? 0) > (a.at ?? 0) ? b : a);
const least = (a: number | null | undefined, b: number | null | undefined) => (a == null ? b ?? null : b == null ? a : Math.min(a, b));
const most = (a?: number, b?: number) => (a === undefined ? b : b === undefined ? a : Math.max(a, b));

function both(a: Entry, b: Entry): Entry {
  const quick = a.best !== null && (b.best === null || a.best <= b.best) ? a : b;
  return {
    played: a.played + b.played, won: a.won + b.won, best: least(a.best, b.best), pace: quick.pace,
    // A streak runs on whichever device was played last.
    streak: later(a, b).streak, bestStreak: Math.max(a.bestStreak, b.bestStreak),
    speed: most(a.speed, b.speed), thrift: most(a.thrift, b.thrift), at: most(a.at, b.at),
  };
}

/**
 * Every device keeps its own log and only ever changes that one. What the player sees is all of them added up, so
 * two devices cannot overwrite each other, whatever order they are heard from.
 */
export function addUp(logs: readonly Log[]): Log {
  const out = structuredClone(EMPTY_LOG);
  for (const l of logs) {
    out.seconds += l.seconds; out.cubes += l.cubes; out.mines += l.mines;
    for (const [k, e] of Object.entries(l.entries)) out.entries[k] = Object.hasOwn(out.entries, k) ? both(out.entries[k]!, e) : e;
    for (const [k, n] of Object.entries(l.stars)) out.stars[+k] = Math.max(out.stars[+k] ?? 0, n);
    for (const [k, d] of Object.entries(l.dailies)) {
      const had = out.dailies[k];
      if (!had || (d.clean && !had.clean) || (d.clean === had.clean && d.time < had.time)) out.dailies[k] = d;
    }
  }
  return out;
}
