import { signal } from '@preact/signals';
import { browserSupportsWebAuthn, startAuthentication, startRegistration } from '@simplewebauthn/browser';
import * as a from '../app/session';
import { cleanLog, readRaw, write } from '../app/store';
import { t } from '../words';
import { call, deviceId, why } from './api';
import type { Me } from './wire';

/** Signed in as far as this browser knows. The cookie itself is out of reach for scripts. */
export const signedIn = signal(readRaw('account') === true);
export const syncedAt = signal<number | null>(null);
export const working = signal(false);
export const canPasskey = browserSupportsWebAuthn();

const mark = (on: boolean) => { signedIn.value = on; write('account', on || null); if (!on) syncedAt.value = null; };
const erasedAt = () => { const v: unknown = readRaw('erased'); return typeof v === 'number' ? v : 0; };

/** Take in what the server has from the other devices. */
function absorb(me: Me) {
  if (me.erased > erasedAt()) {
    // Another device erased everything. That was meant for this one as well.
    a.eraseLog();
    write('erased', me.erased);
    later(500);
  }
  const mine = deviceId();
  const logs = me.logs.filter((l) => l.device !== mine).map((l) => cleanLog(l.log));
  a.others.value = logs;
  write('others', logs.length ? logs : null);
  if (me.nick && !a.settings.value.nick) a.set('nick', me.nick);
  syncedAt.value = Date.now();
}

/** Send this device's log, get everybody else's. */
export async function sync() {
  if (!signedIn.value) return;
  try { absorb(await call<Me>('log', { device: deviceId(), log: a.own.value, erased: erasedAt() }, 'PUT')); }
  catch (e) { if (why(e) === 'signedout') mark(false); }
}
let timer = 0;
const later = (ms: number) => { clearTimeout(timer); timer = window.setTimeout(() => void sync(), ms); };

async function passkey(f: () => Promise<unknown>) {
  if (working.value) return;
  working.value = true;
  try {
    await f();
    mark(true);
    await sync();
    a.say(t('signedInToast'));
  } catch (e) {
    // Closing the browser's own dialog is an answer, not a problem.
    if ((e as Error).name !== 'NotAllowedError') a.say(t(why(e) === 'offline' ? 'offline' : 'keyFailed'));
  } finally { working.value = false; }
}
type Asked<T> = { id: string; options: T };
export const create = () => passkey(async () => {
  const { id, options } = await call<Asked<Parameters<typeof startRegistration>[0]['optionsJSON']>>('passkey/new', {});
  await call('passkey/made', { id, response: await startRegistration({ optionsJSON: options }), nick: a.settings.value.nick });
});
export const enter = () => passkey(async () => {
  const { id, options } = await call<Asked<Parameters<typeof startAuthentication>[0]['optionsJSON']>>('passkey/ask', {});
  await call('passkey/use', { id, response: await startAuthentication({ optionsJSON: options }) });
});
/** This device keeps what was played on it. */
function leave() {
  a.others.value = [];
  write('others', null);
  mark(false);
}
export async function signOut() {
  try { await sync(); await call('signout', {}); leave(); } catch (e) { a.say(t(why(e) === 'offline' ? 'offline' : 'keyFailed')); }
}
export async function deleteAccount() {
  try { await call('me', {}, 'DELETE'); leave(); a.say(t('deleted')); } catch (e) { a.say(t(why(e) === 'offline' ? 'offline' : 'keyFailed')); }
}
/** Erase the stats here and, when signed in, everywhere. */
export async function erase() {
  if (signedIn.value) {
    try { write('erased', (await call<{ erased: number }>('log', {}, 'DELETE')).erased); }
    catch { return a.say(t('offline')); }
  }
  a.eraseLog();
}
export const saveNick = (nick: string) => { if (signedIn.value) void call('nick', { nick }, 'PUT').catch(() => {}); };

export function startAccount() {
  if (signedIn.value) later(1500);
  a.session.on.end.push(() => { if (signedIn.value) later(1500); });
  document.addEventListener('visibilitychange', () => { if (!document.hidden && signedIn.value && Date.now() - (syncedAt.value ?? 0) > 60_000) later(300); });
  addEventListener('online', () => later(1000));
}
