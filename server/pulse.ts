import { BREAKS, COUNTED, COUNT_LEVELS, TIME_MOST } from '../src/online/wire';
import { isSite } from '../src/online/source';
import { Refuse, body, json, type Env } from './http';
import { tally } from './tally';

const has = <T extends string>(list: readonly T[], v: unknown): v is T => list.some((x) => x === v);

/** Add to the day's totals. Only words from fixed lists and names of websites get in, so nothing personal can. */
export async function pulse(req: Request, env: Env): Promise<Response> {
  const b = await body(req, 4000), add = new Map<string, number>();
  const bump = (...key: [what: string, level: string, detail: string]) => { const k = key.join(' '); add.set(k, (add.get(k) ?? 0) + 1); };
  if (!Array.isArray(b.games) || b.games.length > 40) throw new Refuse(400, 'shape');
  for (const g of b.games as Record<string, unknown>[]) {
    if (!g || !has(COUNTED, g.what) || !has(COUNT_LEVELS, g.level) || !Number.isInteger(g.tenth) || (g.tenth as number) < 0 || (g.tenth as number) > 9) throw new Refuse(400, 'shape');
    bump(g.what, g.level, g.what === 'start' || g.what === 'won' ? '-' : String(g.tenth));
  }
  if (b.time !== undefined) {
    const all = b.time && typeof b.time === 'object' ? Object.entries(b.time) : [];
    if (!all.length || !all.every(([l, n]) => has(COUNT_LEVELS, l) && Number.isInteger(n) && n > 0) || all.reduce((s, [, n]) => s + n, 0) > TIME_MOST) throw new Refuse(400, 'shape');
    for (const [l, n] of all) add.set(`time ${l} -`, n);
  }
  if (b.visit !== undefined) {
    const v = b.visit as Record<string, unknown> | null;
    if (!v || typeof v !== 'object') throw new Refuse(400, 'shape');
    bump('visit', '-', v.back ? 'back' : 'new');
    bump('device', '-', v.touch ? 'touch' : 'desk');
    if (has(['direct', 'friend', 'other'], v.from) || isSite(v.from)) bump('from', '-', v.from);
  }
  if (has(COUNT_LEVELS, b.first)) bump('first', b.first, '-');
  if (has(BREAKS, b.broke)) bump('broke', '-', b.broke);
  const day = new Date().toISOString().slice(0, 10);
  if (add.size) await tally(env).add([...add].map(([k, n]) => {
    const [what, level, detail] = k.split(' ') as [string, string, string];
    return { day, what, level, detail, n };
  }));
  return json({ ok: true });
}
