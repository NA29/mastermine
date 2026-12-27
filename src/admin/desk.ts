import { computed, signal } from '@preact/signals';
import { readRaw, write } from '../app/store';
import { figures } from './figures';
import type { Done, OwnerBoard, Refusal, Stats, Struck } from './wire';

/* What the owner's page knows, and every call it makes. The key passes through `open` and is kept nowhere. */

export const PERIODS = [[1, 'Today'], [7, '7 days'], [28, '28 days'], [90, '90 days'], [365, '1 year']] as const;

export interface State {
  /** 'asking' until the server has said whether this browser is signed in. */
  door: 'asking' | 'shut' | 'open';
  /** The period asked for. The one on screen is stats.days, until the new numbers are in. If they never come, back to that. */
  days: number;
  stats: Stats | null;
  /** When those numbers came. */
  at: number;
  busy: boolean;
  /** Why the last call failed, in words. */
  trouble: string;
  /** Goes up when everything is to be loaded again. */
  round: number;
}
const wanted = readRaw<unknown>('period');
export const state = signal<State>({ door: 'asking', days: PERIODS.find(([d]) => d === wanted)?.[0] ?? 7, stats: null, at: 0, busy: false, trouble: '', round: 0 });
const set = (s: Partial<State>) => { state.value = { ...state.value, ...s }; };

const shown = computed(() => state.value.stats);
export const numbers = computed(() => shown.value && figures(shown.value));

const WHY: Record<Refusal | 'offline', string> = {
  key: 'Wrong key.',
  nokey: 'No key is set on the server. It needs one of at least 12 characters.',
  slow: 'Too many tries. Wait a minute.',
  day: 'There is no such day.',
  shape: 'The server did not understand that.',
  server: 'Something went wrong on the server.',
  offline: 'No connection.',
};
export class Trouble extends Error { constructor(readonly why: keyof typeof WHY) { super(WHY[why]); } }

async function post<T extends object>(what: string, body: object): Promise<T> {
  let r: Response, v: unknown = null;
  try {
    r = await fetch(`/api/admin/${what}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.timeout(20_000) });
  } catch { throw new Trouble('offline'); }
  try { v = await r.json(); } catch { /* not from our server */ }
  if (r.ok && v && typeof v === 'object') return v as T;
  const why = (v as { error?: string } | null)?.error ?? '';
  throw new Trouble(Object.hasOwn(WHY, why) ? (why as Refusal) : 'server');
}
export const words = (e: unknown) => (e instanceof Trouble ? e.message : WHY.server);
/** A cookie that ran out ends everything at once, whichever call found out. */
const inside = async <T extends object>(what: string, body: object) => {
  try { return await post<T>(what, body); } catch (e) {
    if (e instanceof Trouble && e.why === 'key') set({ door: 'shut', stats: null, busy: false, trouble: '' });
    throw e;
  }
};

let asked = 0;
async function load() {
  const mine = ++asked;
  set({ busy: true, trouble: '' });
  try {
    const stats = await inside<Stats>('stats', { days: state.value.days });
    if (mine !== asked) return;
    set({ door: 'open', stats, at: Date.now(), busy: false });
    write('period', stats.days);
  } catch (e) {
    if (mine === asked && !(e instanceof Trouble && e.why === 'key')) set({ busy: false, trouble: words(e), days: state.value.stats?.days ?? state.value.days });
  }
}
export const arrive = load;
export const refresh = () => { set({ round: state.value.round + 1 }); return load(); };
export function choose(days: number) {
  if (days === state.value.days && !state.value.trouble) return;
  set({ days });
  void load();
}

export async function open(key: string) {
  set({ busy: true, trouble: '' });
  try { await post<Done>('open', { key }); } catch (e) { set({ busy: false, trouble: words(e) }); return; }
  await load();
  if (state.value.door === 'shut' && !state.value.trouble) set({ trouble: 'The key fits, but this browser does not keep cookies.' });
}
export async function shut() {
  try { await inside<Done>('shut', {}); } catch (e) {
    // The cookie is still there, so saying "locked" would be untrue.
    if (state.value.door === 'open') set({ trouble: `${words(e)} Still open.` });
    return;
  }
  asked++;
  set({ door: 'shut', stats: null, busy: false, trouble: '' });
}

export const board = (day: string) => inside<OwnerBoard>('board', { day });
export const strike = (day: string, id: number, whole: boolean) => inside<Struck>('strike', { day, id, whole });
