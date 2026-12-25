import * as a from '../app/session';
import { readRaw, write } from '../app/store';
import { lang } from '../i18n';
import type { Pulse } from './wire';

/* Anonymous totals. What leaves here is "one medium game was started", never who, where or when exactly. */

const quiet = () => {
  const n = navigator as Navigator & { globalPrivacyControl?: boolean };
  return n.globalPrivacyControl === true || n.doNotTrack === '1';
};
/** The browser asks every site not to track. This would not, but the wish is clear enough. */
export const muzzled = quiet();
const allowed = () => a.settings.value.share && !muzzled;

let games: Pulse['games'] = [], visit: Pulse['visit'], timer = 0;

function flush() {
  clearTimeout(timer);
  timer = 0;
  if (!games.length && !visit) return;
  const body = JSON.stringify({ games: games.slice(0, 40), visit } satisfies Pulse);
  games = games.slice(40);
  visit = undefined;
  // Leaves on its own even when the page is closing. If nobody is there to hear it, nothing is lost.
  try { navigator.sendBeacon(new URL('api/pulse', document.baseURI), new Blob([body], { type: 'application/json' })); } catch { /* fine */ }
}

const level = (): Pulse['games'][number]['level'] => {
  const r = a.run.value;
  return r.kind === 'free' ? (r.key.split(' ')[0] as 'easy') : r.kind;
};

export function startPulse() {
  a.session.on.count.push((what, tenth) => {
    if (!allowed()) return;
    games.push({ what, level: level(), tenth });
    timer ||= window.setTimeout(flush, 20_000);
  });
  const hello = () => {
    if (!allowed() || document.hidden) return;
    const last: unknown = readRaw('seen');
    if (last === a.today.value) return;
    write('seen', a.today.value);
    visit = { back: typeof last === 'string', lang: lang.value, touch: a.coarse.value };
    timer ||= window.setTimeout(flush, 5000);
  };
  setTimeout(hello, 3000);
  // The session notes that a game was left before this runs, because it listened first.
  document.addEventListener('visibilitychange', () => (document.hidden ? flush() : hello()));
  addEventListener('pagehide', flush);
}
