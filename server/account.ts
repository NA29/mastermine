import { generateAuthenticationOptions, generateRegistrationOptions, verifyAuthenticationResponse, verifyRegistrationResponse } from '@simplewebauthn/server';
import type { Me } from '../src/online/wire';
import { Refuse, body, hex, json, random, sha256, type Env } from './http';
import { publicName } from './names';

const DAY = 86_400_000, STAY = 180 * DAY, FRESH = 5 * 60_000, MAX_DEVICES = 20, MAX_LOG = 64_000;
const NAME = 'Determine';

const b64 = (b: Uint8Array) => btoa(String.fromCharCode(...b));
const unb64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

const token = (req: Request) => /(?:^|;\s*)sid=([0-9a-f]{64})(?:;|$)/.exec(req.headers.get('cookie') ?? '')?.[1];
const cookie = (url: URL, value: string, age: number) => `sid=${value}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${age}${url.protocol === 'https:' ? '; Secure' : ''}`;

/** The account this request is signed in to, or null. */
export async function whoIs(req: Request, env: Env): Promise<string | null> {
  const t = token(req);
  if (!t) return null;
  const row = await env.DB.prepare('SELECT user FROM sessions WHERE hash = ? AND until > ?').bind(hex(await sha256(t)), Date.now()).first<{ user: string }>();
  return row?.user ?? null;
}

async function signIn(env: Env, url: URL, user: string) {
  const t = random(32), now = Date.now();
  await env.DB.batch([
    env.DB.prepare('INSERT INTO sessions VALUES (?, ?, ?)').bind(hex(await sha256(t)), user, now + STAY),
    env.DB.prepare('DELETE FROM sessions WHERE until < ?').bind(now),
  ]);
  return json({ ok: true }, 200, { 'set-cookie': cookie(url, t, STAY / 1000) });
}

async function remember(env: Env, challenge: string, user: string | null) {
  const id = random(), now = Date.now();
  await env.DB.batch([
    env.DB.prepare('DELETE FROM challenges WHERE until < ?').bind(now),
    env.DB.prepare('INSERT INTO challenges VALUES (?, ?, ?, ?)').bind(id, challenge, user, now + FRESH),
  ]);
  return id;
}
/** Every challenge works once. */
async function recall(env: Env, id: unknown) {
  const row = typeof id === 'string' ? await env.DB.prepare('DELETE FROM challenges WHERE id = ? AND until > ? RETURNING challenge, user').bind(id, Date.now()).first<{ challenge: string; user: string | null }>() : null;
  if (!row) throw new Refuse(400, 'expired');
  return row;
}

export async function account(req: Request, env: Env, url: URL, path: string): Promise<Response> {
  const rp = { expectedOrigin: url.origin, expectedRPID: url.hostname };
  switch (`${req.method} ${path}`) {
    case 'POST passkey/new': {
      const user = random();
      const options = await generateRegistrationOptions({
        rpName: NAME, rpID: url.hostname, userName: NAME, userDisplayName: NAME, userID: new TextEncoder().encode(user) as Uint8Array<ArrayBuffer>,
        attestationType: 'none', authenticatorSelection: { residentKey: 'required', userVerification: 'preferred' },
      });
      return json({ id: await remember(env, options.challenge, user), options });
    }
    case 'POST passkey/made': {
      const b = await body(req, 16_000), { challenge, user } = await recall(env, b.id);
      const v = await verifyRegistrationResponse({ ...rp, response: b.response as never, expectedChallenge: challenge, requireUserVerification: false }).catch(() => null);
      if (!v?.verified || !user) throw new Refuse(400, 'passkey');
      const c = v.registrationInfo.credential;
      await env.DB.batch([
        env.DB.prepare('INSERT INTO users (id, made, nick) VALUES (?, ?, ?)').bind(user, Date.now(), publicName(b.nick) ?? ''),
        env.DB.prepare('INSERT INTO creds VALUES (?, ?, ?, ?, ?)').bind(c.id, user, b64(c.publicKey), c.counter, JSON.stringify(c.transports ?? [])),
      ]);
      return signIn(env, url, user);
    }
    case 'POST passkey/ask': {
      // No list of keys to choose from: the device knows which ones belong here.
      const options = await generateAuthenticationOptions({ rpID: url.hostname, userVerification: 'preferred' });
      return json({ id: await remember(env, options.challenge, null), options });
    }
    case 'POST passkey/use': {
      const b = await body(req, 16_000), { challenge } = await recall(env, b.id);
      const response = b.response as { id?: unknown };
      const cred = typeof response?.id === 'string' ? await env.DB.prepare('SELECT * FROM creds WHERE id = ?').bind(response.id).first<{ id: string; user: string; key: string; counter: number; transports: string }>() : null;
      if (!cred) throw new Refuse(404, 'unknown');
      const v = await verifyAuthenticationResponse({
        ...rp, response: response as never, expectedChallenge: challenge, requireUserVerification: false,
        credential: { id: cred.id, publicKey: unb64(cred.key), counter: cred.counter, transports: JSON.parse(cred.transports) },
      }).catch(() => null);
      if (!v?.verified) throw new Refuse(400, 'passkey');
      await env.DB.prepare('UPDATE creds SET counter = ? WHERE id = ?').bind(v.authenticationInfo.newCounter, cred.id).run();
      return signIn(env, url, cred.user);
    }
    case 'POST signout': {
      const t = token(req);
      if (t) await env.DB.prepare('DELETE FROM sessions WHERE hash = ?').bind(hex(await sha256(t))).run();
      return json({ ok: true }, 200, { 'set-cookie': cookie(url, '', 0) });
    }
  }

  const user = await whoIs(req, env);
  if (!user) throw new Refuse(401, 'signedout');
  switch (`${req.method} ${path}`) {
    case 'GET me': return json(await me(env, user));
    case 'PUT log': {
      const b = await body(req, MAX_LOG + 1000), { device, log } = b, text = JSON.stringify(log ?? null);
      if (typeof device !== 'string' || !/^[0-9a-f]{32}$/.test(device) || !text.startsWith('{') || text.length > MAX_LOG) throw new Refuse(400, 'log');
      const u = await env.DB.prepare('SELECT erased, (SELECT count(*) FROM logs WHERE user = users.id AND device <> ?) others FROM users WHERE id = ?').bind(device, user).first<{ erased: number; others: number }>();
      // A device that has not heard about an erase yet must not bring everything back. It is told instead.
      if (u && u.erased <= +(b.erased ?? 0) && u.others < MAX_DEVICES)
        await env.DB.prepare('INSERT INTO logs VALUES (?, ?, ?, ?) ON CONFLICT DO UPDATE SET log = excluded.log, at = excluded.at').bind(user, device, text, Date.now()).run();
      return json(await me(env, user));
    }
    case 'PUT nick': {
      const nick = publicName((await body(req)).nick);
      if (nick === null) throw new Refuse(400, 'name');
      await env.DB.prepare('UPDATE users SET nick = ? WHERE id = ?').bind(nick, user).run();
      return json({ ok: true });
    }
    case 'DELETE log': {
      const erased = Date.now();
      await env.DB.batch([
        env.DB.prepare('DELETE FROM logs WHERE user = ?').bind(user),
        env.DB.prepare('UPDATE users SET erased = ? WHERE id = ?').bind(erased, user),
      ]);
      return json({ erased });
    }
    case 'DELETE me': {
      await env.DB.batch(['logs', 'sessions', 'creds'].map((t) => env.DB.prepare(`DELETE FROM ${t} WHERE user = ?`).bind(user)).concat(env.DB.prepare('DELETE FROM users WHERE id = ?').bind(user)));
      return json({ ok: true }, 200, { 'set-cookie': cookie(url, '', 0) });
    }
  }
  throw new Refuse(404, 'nothing');
}

async function me(env: Env, user: string): Promise<Me> {
  const [u, logs] = await Promise.all([
    env.DB.prepare('SELECT nick, erased FROM users WHERE id = ?').bind(user).first<{ nick: string; erased: number }>(),
    env.DB.prepare('SELECT device, log FROM logs WHERE user = ?').bind(user).all<{ device: string; log: string }>(),
  ]);
  return { nick: u?.nick ?? '', erased: u?.erased ?? 0, logs: logs.results.map((l) => ({ device: l.device, log: JSON.parse(l.log) as unknown })) };
}
