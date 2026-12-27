import type { DailyBoard } from './daily';
import type { RaceRoom } from './race';
import type { Tally } from './tally';

export interface Env {
  ASSETS: Fetcher;
  DAILY: DurableObjectNamespace<DailyBoard>;
  RACE: DurableObjectNamespace<RaceRoom>;
  TALLY: DurableObjectNamespace<Tally>;
  LIMIT: RateLimit;
  /** Opens /admin. Set with `wrangler secret put ADMIN_KEY`. Without one the page stays shut. */
  ADMIN_KEY?: string;
}

/** An answer the game knows how to explain. */
export class Refuse extends Error { constructor(readonly status: number, readonly why: string) { super(why); } }

export const json = (body: unknown, status = 200, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff', ...headers } });

/** A JSON object no larger than it has any reason to be. */
export async function body(req: Request, max = 4096): Promise<Record<string, unknown>> {
  if (!req.headers.get('content-type')?.startsWith('application/json')) throw new Refuse(415, 'type');
  if (+(req.headers.get('content-length') ?? 0) > max) throw new Refuse(413, 'size');
  const text = await req.text();
  if (text.length > max) throw new Refuse(413, 'size');
  try {
    const v: unknown = JSON.parse(text);
    if (v && typeof v === 'object' && !Array.isArray(v)) return v as Record<string, unknown>;
  } catch { /* below */ }
  throw new Refuse(400, 'json');
}

export const hex = (b: ArrayBuffer | Uint8Array) => [...new Uint8Array(b as ArrayBuffer)].map((x) => x.toString(16).padStart(2, '0')).join('');
export const random = (bytes = 16) => hex(crypto.getRandomValues(new Uint8Array(bytes)));
export const sha256 = async (s: string) => new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)));
