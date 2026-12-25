import { signal } from '@preact/signals';
import * as a from '../app/session';
import type { Step } from '../core/replay';
import { BOARD_VERSION } from '../core/version';
import { call, playerId, why } from './api';
import type { DayBoard } from './wire';

export type Standing = 'busy' | 'offline' | DayBoard;
/** Leaderboards by day, as last heard. */
export const boards = signal<Record<string, Standing>>({});
/** What became of the try that just ended. */
export const outcome = signal<null | 'busy' | 'ranked' | 'spent' | 'notFirst' | 'notClean' | 'offline' | 'refused'>(null);

const who = () => ({ 'x-player': playerId() });
const put = (day: string, s: Standing) => { boards.value = { ...boards.value, [day]: s }; };

export async function load(day: string) {
  if (typeof boards.value[day] !== 'object') put(day, 'busy');
  try { put(day, await call<DayBoard>(`daily/${day}`, undefined, 'GET', who())); } catch { if (typeof boards.value[day] !== 'object') put(day, 'offline'); }
}
export async function rename(day: string, name: string): Promise<string | null> {
  try { put(day, await call<DayBoard>('daily/name', { day, name, version: BOARD_VERSION }, 'POST', who())); return null; } catch (e) { return why(e); }
}

/** Why the game under way is not on the leaderboard, when it is not. */
let without: 'notFirst' | 'offline' = 'offline';

/** Ask for the one counted try. The game does not wait for the answer. */
async function enter(day: string) {
  without = 'offline';
  const token = a.board.value;
  try {
    const { ticket } = await call<{ ticket: string }>('daily/start', { day, name: a.settings.value.nick, version: BOARD_VERSION }, 'POST', who());
    const r = a.run.value;
    if (a.board.value !== token || r.kind !== 'daily') return;
    a.run.value = { ...r, ticket };
    a.session.persist();
  } catch (e) { if (a.board.value === token) without = why(e) === 'used' ? 'notFirst' : 'offline'; }
}

async function hand(day: string, ticket: string, steps: readonly Step[], won: boolean) {
  try {
    const b = await call<DayBoard>('daily/finish', { day, ticket, steps, version: BOARD_VERSION }, 'POST', who());
    put(day, b);
    if (won) outcome.value = b.you ? 'ranked' : 'refused';
  } catch (e) { if (won) outcome.value = why(e) === 'offline' ? 'offline' : 'refused'; }
}

export function startDaily() {
  a.session.on.begin.push(() => {
    outcome.value = null;
    const r = a.run.value;
    if (r.kind === 'daily') void enter(r.day);
  });
  a.session.on.end.push((res) => {
    const r = a.run.value;
    outcome.value = null;
    if (r.kind !== 'daily') return;
    const { steps } = a.session;
    if (res.assisted) outcome.value = 'notClean';
    else if (!r.ticket) outcome.value = without;
    else if (!res.won) outcome.value = 'spent';
    else outcome.value = 'busy';
    if (r.ticket && steps && !res.assisted) void hand(r.day, r.ticket, steps, res.won);
  });
}
