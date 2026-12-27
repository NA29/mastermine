import { BOARD_VERSION } from '../src/core/version';
import { CODE } from '../src/online/wire';
import { admin, page } from './admin';
import { DailyBoard, current } from './daily';
import { Refuse, body, json, type Env } from './http';
import { publicName } from './names';
import { pulse } from './pulse';
import { RaceRoom } from './race';
import { Tally } from './tally';

export { DailyBoard, RaceRoom, Tally };

const HOUR = 3_600_000, LETTERS = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';
const code = () => {
  let out = '';
  // 248 is the last multiple of 31 in a byte, so every letter is equally likely.
  while (out.length < 6) for (const b of crypto.getRandomValues(new Uint8Array(12))) if (b < 248 && out.length < 6) out += LETTERS[b % 31];
  return out;
};

/** Who is playing: a random number this browser made up. */
function player(req: Request) {
  const id = req.headers.get('x-player') ?? '';
  if (!/^[0-9a-f]{32}$/.test(id)) throw new Refuse(400, 'player');
  return id;
}

async function route(req: Request, env: Env, url: URL): Promise<Response> {
  const path = url.pathname.slice(5), [head, tail] = path.split('/');
  if (path === 'hello') return json({ mastermine: BOARD_VERSION });
  // Browsers always say where a request that changes something comes from. Only this page may send them.
  const socket = req.headers.get('upgrade') === 'websocket';
  if ((req.method !== 'GET' || socket) && req.headers.get('origin') !== url.origin) throw new Refuse(403, 'origin');
  if (req.method !== 'GET' || socket) {
    const { success } = await env.LIMIT.limit({ key: `${head} ${req.headers.get('cf-connecting-ip') ?? 'local'}` });
    // Counts are not worth an error message.
    if (!success && head === 'pulse') return json({ ok: false });
    if (!success) throw new Refuse(429, 'slow');
  }

  if (head === 'admin') return admin(req, env, tail ?? '');
  if (path === 'pulse' && req.method === 'POST') return pulse(req, env);

  if (head === 'daily') {
    if (req.method === 'GET') {
      const day = tail ?? '';
      if (!current(day, Date.now(), 72 * HOUR)) throw new Refuse(404, 'day');
      return json(await env.DAILY.getByName(day).board(day, player(req)));
    }
    if (req.method !== 'POST') throw new Refuse(405, 'method');
    const b = await body(req, 200_000), day = String(b.day), who = player(req);
    if (b.version !== BOARD_VERSION) throw new Refuse(409, 'version');
    // Finishing just after midnight still counts.
    if (!current(day, Date.now(), tail === 'start' ? 0 : 6 * HOUR)) throw new Refuse(404, 'day');
    const board = env.DAILY.getByName(day);
    if (tail === 'start') {
      const r = await board.start(day, who, publicName(b.name) ?? '');
      return 'refused' in r ? json({ error: r.refused }, 409) : json(r);
    }
    if (tail === 'finish') {
      const r = await board.finish(day, who, String(b.ticket), b.steps);
      return 'refused' in r ? json({ error: r.refused }, 409) : json(await board.board(day, who));
    }
    if (tail === 'name') {
      const name = publicName(b.name);
      if (name === null) throw new Refuse(400, 'name');
      await board.rename(who, name);
      return json(await board.board(day, who));
    }
  }

  if (head === 'race') {
    if (!tail && req.method === 'POST') {
      for (let k = 0; k < 5; k++) { const c = code(); if (await env.RACE.getByName(c).open()) return json({ code: c }); }
      throw new Refuse(503, 'busy');
    }
    if (tail && CODE.test(tail) && socket) return env.RACE.getByName(tail).fetch(req);
  }
  throw new Refuse(404, 'nothing');
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    // Only Cloudflare adds cf-ray, so this leaves the local server alone.
    if (url.protocol === 'http:' && req.headers.has('cf-ray')) return Response.redirect(url.href.replace('http:', 'https:'), 308);
    if (url.pathname === '/admin') return page(req, env);
    if (!url.pathname.startsWith('/api/')) return env.ASSETS.fetch(req);
    try { return await route(req, env, url); } catch (e) {
      if (e instanceof Refuse) return json({ error: e.why }, e.status);
      console.error(e);
      return json({ error: 'server' }, 500);
    }
  },
} satisfies ExportedHandler<Env>;
