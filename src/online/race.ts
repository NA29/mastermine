import { signal } from '@preact/signals';
import * as a from '../app/session';
import type { Step } from '../core/replay';
import { call, secret, socketUrl, why } from './api';
import { CODE, type Block, type FromRoom, type Phase, type Racer, type ToRoom } from './wire';

export interface Room { code: string; you: number; phase: Phase; block: Block; players: Racer[] }
export const room = signal<Room | null>(null);
/** The link to the room is down and being mended. */
export const lost = signal(false);
export const trouble = signal<null | 'offline' | 'gone' | 'full' | 'started' | 'slow'>(null);
export const joining = signal(false);
/** Seconds until the race starts, or 0. */
export const count = signal(0);

let socket: WebSocket | null = null, code = '', token = '', tries = 0, retry = 0, beat = 0, heard = 0;
let race = 0, sent = 0, countdown = 0;

const say = (m: ToRoom) => { if (socket?.readyState === WebSocket.OPEN) socket.send(JSON.stringify(m)); };
export const me = () => room.value?.players.find((p) => p.id === room.value!.you);
export const link = () => `${location.origin}${location.pathname}#race=${code}`;

export async function make() {
  if (joining.value) return;
  joining.value = true;
  trouble.value = null;
  try { join((await call<{ code: string }>('race', {})).code); }
  catch (e) { joining.value = false; trouble.value = why(e) === 'slow' ? 'slow' : 'offline'; }
}
const address = (hash: string) => history.replaceState(null, '', location.pathname + location.search + hash);

export function join(c: string) {
  leave();
  code = c.toUpperCase();
  if (!CODE.test(code)) { trouble.value = 'gone'; address(''); return; }
  address(`#race=${code}`);
  trouble.value = null;
  joining.value = true;
  tries = 0;
  // A reload in the middle of a race comes back as the same player.
  try { token = sessionStorage.getItem('mastermine.race.' + code) ?? secret(); sessionStorage.setItem('mastermine.race.' + code, token); } catch { token = secret(); }
  connect();
}
function connect() {
  const s = (socket = new WebSocket(socketUrl(`race/${code}`)));
  heard = Date.now();
  s.onopen = () => say({ t: 'hi', name: a.settings.value.nick, token });
  s.onmessage = (e) => { heard = Date.now(); if (s === socket) hear(JSON.parse(e.data as string) as FromRoom); };
  s.onclose = () => { if (s === socket) mend(); };
  clearInterval(beat);
  beat = window.setInterval(() => {
    // A dead connection can look alive for minutes. Two unanswered calls are enough.
    if (Date.now() - heard > 22_000) { s.onclose = null; s.close(); if (s === socket) mend(); } else say({ t: 'ping' });
  }, 10_000);
}
function mend() {
  socket = null;
  clearInterval(beat);
  if (!room.value && tries >= 2) { joining.value = false; trouble.value = 'offline'; return; }
  if (tries > 12) { const r = room.value; leave(); if (r) trouble.value = 'offline'; return; }
  lost.value = !!room.value;
  retry = window.setTimeout(connect, Math.min(5000, 400 * 2 ** tries++));
}
export function leave() {
  clearTimeout(retry); clearInterval(beat); clearInterval(countdown);
  const s = socket;
  socket = null;
  s?.close();
  if (location.hash.startsWith('#race=')) address('');
  room.value = null; joining.value = false; lost.value = false; count.value = 0; race = 0;
}

function hear(m: FromRoom) {
  switch (m.t) {
    case 'bad': leave(); trouble.value = m.why; return;
    case 'room': {
      const { you, phase, block, players } = m, first = !room.value;
      tries = 0; joining.value = false; lost.value = false;
      room.value = { code, you, phase, block, players };
      if (first) a.panel.value = 'race';
      // Somebody asked for another one: back to the room.
      if (phase === 'lobby' && race) { race = 0; if (a.screen.value === 'play' && a.run.value.kind === 'race') a.session.quit(); a.panel.value = 'race'; }
      return;
    }
    case 'at': if (room.value) room.value = { ...room.value, players: room.value.players.map((p) => (p.id === m.id ? { ...p, progress: m.progress } : p)) }; return;
    case 'go': return go(m);
  }
}

function go(m: Extract<FromRoom, { t: 'go' }>) {
  const mine = a.session.steps, same = race === m.n && a.run.value.kind === 'race' && a.screen.value === 'play' && !!mine;
  if (same && m.steps.length <= mine.length && m.steps.every((s, k) => s[2] === mine[k]![2] && s[1] === mine[k]![1]) && lostTouch) {
    // Only the line was down: say again whatever the server missed.
    lostTouch = false;
    sent = m.steps.length;
    while (sent < mine.length) step(mine[sent]!);
    return;
  }
  lostTouch = false;
  race = m.n;
  sent = m.steps.length;
  const at = Date.now() + m.in;
  clearInterval(countdown);
  const begin = () => {
    clearInterval(countdown);
    count.value = 0;
    a.session.race(m.spec, m.start, m.mines, m.steps, at);
  };
  if (m.in <= 0) return begin();
  a.panel.value = 'race';
  const tick = () => { count.value = Math.ceil((at - Date.now()) / 1000); if (Date.now() >= at) begin(); };
  tick();
  countdown = window.setInterval(tick, 50);
}
/** True from the moment the line drops until the server has said where it stands. */
let lostTouch = false;
lost.subscribe((on) => { if (on) lostTouch = true; });

const step = (s: Step) => { say({ t: 'step', n: race, k: sent, s }); sent++; };

export const set = (block: Block) => say({ t: 'set', block });
export const ready = (on: boolean) => say({ t: 'ready', on });
export const start = () => say({ t: 'start' });
export const again = () => say({ t: 'again' });
export const rename = () => say({ t: 'hi', name: a.settings.value.nick, token });

/** Where this player came, once finished. */
export function place(): { place: number; of: number } | null {
  const r = room.value, mine = me();
  if (!r || !mine || mine.ms === null) return null;
  const field = r.players.filter((p) => p.racing);
  return { place: field.filter((p) => p.ms !== null && p.ms < mine.ms!).length + 1, of: field.length };
}

export function startRace() {
  a.session.on.step.push((s) => { if (a.run.value.kind === 'race' && !lost.value) step(s); });
}
