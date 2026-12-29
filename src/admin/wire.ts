import type { COUNT_LEVELS } from '../online/wire';

/* What the owner's page and the server say to each other. Every call is a POST to /api/admin/<name>. */

export type Level = (typeof COUNT_LEVELS)[number];
/** One total: how many, or for 'time' how many seconds. `level` and `detail` are '-' when they mean nothing. */
export interface Count { day: string; what: string; level: string; detail: string; n: number }

/** stats { days } */
export interface Stats {
  /** Today for the server, whose days start at midnight UTC. */
  today: string;
  /** The first day anything was counted, or null. */
  first: string | null;
  days: number;
  /** The `days` up to and including today, and the visits, starts and time of as many before them to compare with.
   *  Where visits came from is added up over the period and filed under its last day. */
  rows: Count[];
}
/** board { day } */
export interface OwnerBoard { day: string; tried: number; cleared: number; rows: { id: number; place: number; name: string; ms: number }[] }
/** strike { day, id, whole }. whole: the time goes too, not only the name. */
export interface Struck { changed: number }
/** open { key } and shut {}: the answer sets or clears a cookie that scripts cannot read. */
export interface Done { ok: true }
/** Any refusal: { error }. 'key' also means the cookie is missing, wrong or too old. */
export type Refusal = 'key' | 'nokey' | 'slow' | 'day' | 'shape' | 'server';

/** Set in localStorage by the owner's page: nothing this browser does is counted. */
export const UNCOUNTED = 'uncounted';
