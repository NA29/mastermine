import { UNCOUNTED } from '../admin/wire';
import * as a from '../app/session';
import { readRaw, write } from '../app/store';
import { source } from './source';
import { TIME_MOST, type Pulse } from './wire';

/* Anonymous totals. What leaves here is "one medium game was started", never who, where or when exactly. */

const quiet = () => {
  const n = navigator as Navigator & { globalPrivacyControl?: boolean };
  return n.globalPrivacyControl === true || n.doNotTrack === '1';
};
/** The browser asks every site not to track. This would not, but the wish is clear enough. */
export const muzzled = quiet();
/** Browsers driven by a program are not players, and the owner's own can be left out. Asked each time: /admin may be open in another tab. */
const allowed = () => a.settings.value.share && !muzzled && !navigator.webdriver && readRaw(UNCOUNTED) !== true;

let games: Pulse['games'] = [], visit: Pulse['visit'], first: Pulse['first'], broke: Pulse['broke'], timer = 0;
let failed = false;
let time: NonNullable<Pulse['time']> = {}, played = 0, touched = 0;
/** Nobody has touched anything for this long: gone, with the game still open. */
const AWAY = 60_000;

function flush() {
  clearTimeout(timer);
  timer = 0;
  if (!games.length && !played && !visit && !first && !broke) return;
  const body = allowed() && JSON.stringify({ games: games.slice(0, 40), ...(played && { time }), visit, first, broke } satisfies Pulse);
  games = body ? games.slice(40) : [];
  visit = first = broke = undefined;
  time = {};
  played = 0;
  if (!body) return;
  // Leaves on its own even when the page is closing. If nobody is there to hear it, nothing is lost.
  try { navigator.sendBeacon(new URL('api/pulse', document.baseURI), new Blob([body], { type: 'application/json' })); } catch { /* fine */ }
}

const level = (): Pulse['games'][number]['level'] => {
  const r = a.run.value;
  return r.kind === 'free' ? (r.key.split(' ')[0] as 'easy') : r.kind;
};

/** Once a second: is somebody playing right now? Counted as it goes, so games that are lost or left count as much as won ones. */
function tick() {
  const on = a.status.value === 'playing' || a.penalty.value > Date.now();
  if (!on || a.screen.value !== 'play' || a.panel.value || a.blind.value || document.hidden || performance.now() - touched > AWAY || !allowed()) return;
  const l = level();
  time[l] = (time[l] ?? 0) + 1;
  if (++played >= TIME_MOST) flush();
}

/** The game could not run. Once per page is enough, and it goes out at once: the player is about to leave. */
export function stopped(why: NonNullable<Pulse['broke']>) {
  if (failed || !allowed()) return;
  failed = true;
  broke = why;
  flush();
}

export function startPulse() {
  let from = source(document.referrer, location.hash, location.hostname);
  if (allowed() && readRaw('seen') === null) write('new', a.today.value);
  addEventListener('error', (e) => { if (e.filename.startsWith(location.origin)) stopped('crash'); });
  a.session.on.count.push((what, tenth) => {
    if (!allowed()) return;
    games.push({ what, level: level(), tenth });
    if (what === 'start' && readRaw('new') !== null) {
      if (readRaw('new') === a.today.value) first = level();
      write('new', null);
    }
    timer ||= window.setTimeout(flush, 20_000);
  });
  const hello = () => {
    if (!allowed() || document.hidden) return;
    const last: unknown = readRaw('seen');
    if (last === a.today.value) return;
    write('seen', a.today.value);
    visit = { back: typeof last === 'string', touch: a.coarse.value, from };
    // A page left open until tomorrow was not sent here again.
    from = 'direct';
    timer ||= window.setTimeout(flush, 5000);
  };
  setTimeout(hello, 3000);
  for (const e of ['pointerdown', 'pointermove', 'wheel', 'keydown']) addEventListener(e, () => { touched = performance.now(); }, { capture: true, passive: true });
  setInterval(tick, 1000);
  // The session notes that a game was left before this runs, because it listened first.
  document.addEventListener('visibilitychange', () => (document.hidden ? flush() : hello()));
  addEventListener('pagehide', flush);
}
