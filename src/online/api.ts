import { readRaw, write } from '../app/store';

/** The server said no, and why. 'offline' when it did not answer at all. */
export class Refused extends Error { constructor(readonly why: string) { super(why); } }

const base = () => new URL('api/', document.baseURI);
export const socketUrl = (path: string) => { const u = new URL(path, base()); u.protocol = u.protocol === 'https:' ? 'wss:' : 'ws:'; return u; };

const random = () => [...crypto.getRandomValues(new Uint8Array(16))].map((b) => b.toString(16).padStart(2, '0')).join('');
const kept = (key: string) => {
  const had: unknown = readRaw(key);
  if (typeof had === 'string' && /^[0-9a-f]{32}$/.test(had)) return had;
  const id = random();
  write(key, id);
  return id;
};
/** Random numbers that say nothing about anyone: one for leaderboards, one to tell synced devices apart. */
let player = '', device = '';
export const playerId = () => (player ||= kept('player'));
export const deviceId = () => (device ||= kept('device'));
export const secret = random;

export async function call<T>(path: string, body?: unknown, method = body === undefined ? 'GET' : 'POST', headers: Record<string, string> = {}): Promise<T> {
  let r: Response;
  try {
    r = await fetch(new URL(path, base()), {
      method, headers: { ...headers, ...(body !== undefined && { 'content-type': 'application/json' }) },
      body: body === undefined ? undefined : JSON.stringify(body), signal: AbortSignal.timeout(12_000), cache: 'no-store',
    });
  } catch { throw new Refused('offline'); }
  // A plain file host answers /api with its own page. That is the same as nobody being there.
  if (!r.headers.get('content-type')?.startsWith('application/json')) throw new Refused('offline');
  const v = (await r.json().catch(() => ({}))) as { error?: string };
  if (!r.ok) throw new Refused(v.error ?? 'server');
  return v as T;
}
export const why = (e: unknown) => (e instanceof Refused ? e.why : 'server');
