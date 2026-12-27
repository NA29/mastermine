import type { Done, OwnerBoard, Stats, Struck } from '../src/admin/wire';
import { Refuse, body, hex, json, sha256, type Env } from './http';
import { DAY, KEEP, begins } from './daily';
import { tally } from './tally';

const text = (s: string) => new TextEncoder().encode(s);
const STAY = 30 * DAY;

/** Without a key of some length nobody gets in at all. */
function secret(env: Env) {
  if (!env.ADMIN_KEY || env.ADMIN_KEY.length < 12) throw new Refuse(503, 'nokey');
  return env.ADMIN_KEY;
}
async function right(given: string, env: Env) {
  // Hashes are equally long, so comparing them says nothing about the key.
  const [a, b] = await Promise.all([sha256(given), sha256(secret(env))]);
  return crypto.subtle.timingSafeEqual(a, b);
}

/** Signed with the admin key itself, so a new key shuts out every browser that was let in with the old one. */
async function sign(until: string, env: Env) {
  const key = await crypto.subtle.importKey('raw', text(secret(env)), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return new Uint8Array(await crypto.subtle.sign('HMAC', key, text(until)));
}
async function letIn(req: Request, env: Env) {
  const [, until, seal] = /(?:^|;\s*)admin=(\d{13})\.([0-9a-f]{64})(?:;|$)/.exec(req.headers.get('cookie') ?? '') ?? [];
  if (!until || !seal) return false;
  const given = Uint8Array.from(seal.match(/../g)!, (x) => parseInt(x, 16));
  return crypto.subtle.timingSafeEqual(given, await sign(until, env)) && +until > Date.now();
}
function cookie(req: Request, value: string, age: number) {
  // Safari keeps no Secure cookie from http, not even on this machine. The address does not tell: `wrangler dev` calls itself
  // mastermine.fun. Online nothing gets here by http, and Cloudflare always adds cf-ray.
  const plain = req.url.startsWith('http:') && !req.headers.has('cf-ray');
  return { 'set-cookie': `admin=${value}; Path=/api/admin; Max-Age=${age / 1000}; HttpOnly; SameSite=Strict${plain ? '' : '; Secure'}` };
}

/** A day whose leaderboard can still exist, as sent by the owner's page. */
function boardDay(v: unknown) {
  const day = String(v), from = begins(day);
  if (from === null || Date.now() < from - 14 * 3_600_000 || Date.now() >= from + KEEP) throw new Refuse(400, 'day');
  return day;
}

export async function admin(req: Request, env: Env, what: string): Promise<Response> {
  // Anything but a POST gets past the rate limit, so it must not learn whether a key is right.
  if (req.method !== 'POST') throw new Refuse(405, 'method');
  if (what === 'shut') return json({ ok: true } satisfies Done, 200, cookie(req, '', 0));
  if (what === 'open') {
    const { key } = await body(req);
    if (!(await right(typeof key === 'string' ? key : '', env))) throw new Refuse(401, 'key');
    const until = String(Date.now() + STAY);
    return json({ ok: true } satisfies Done, 200, cookie(req, `${until}.${hex(await sign(until, env))}`, STAY));
  }
  if (!(await letIn(req, env)) && !(await right(req.headers.get('x-admin-key') ?? '', env))) throw new Refuse(401, 'key');

  const b = await body(req);
  if (what === 'stats') {
    const days = Math.min(365, Math.max(1, Math.trunc(Number(b.days)) || 7)), today = new Date().toISOString().slice(0, 10);
    const back = (n: number) => new Date(Date.parse(today) - n * DAY).toISOString().slice(0, 10);
    return json({ today, days, ...(await tally(env).since(back(days - 1), back(2 * days - 1))) } satisfies Stats);
  }
  if (what === 'board') {
    const day = boardDay(b.day);
    return json({ day, ...(await env.DAILY.getByName(day).owner()) } satisfies OwnerBoard);
  }
  if (what === 'strike') {
    const day = boardDay(b.day);
    if (!Number.isSafeInteger(b.id) || typeof b.whole !== 'boolean') throw new Refuse(400, 'shape');
    return json({ changed: await env.DAILY.getByName(day).strike(b.id as number, b.whole) } satisfies Struck);
  }
  throw new Refuse(404, 'nothing');
}

/** The owner's page is a file like the game's, but nobody else has any business with it, so it goes out with stricter rules. */
export async function page(req: Request, env: Env) {
  const r = await env.ASSETS.fetch(new Request(new URL('/admin', req.url))), headers = new Headers(r.headers);
  headers.delete('etag');
  for (const [k, v] of Object.entries({
    'cache-control': 'no-store, no-transform', 'referrer-policy': 'no-referrer', 'x-robots-tag': 'noindex', 'x-content-type-options': 'nosniff',
    'content-security-policy': "default-src 'none'; script-src 'self'; style-src 'self'; font-src 'self'; img-src 'self' data:; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'",
  })) headers.set(k, v);
  return new Response(r.body, { status: r.status, headers });
}
