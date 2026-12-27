import { DurableObject } from 'cloudflare:workers';
import type { Env } from './http';

export type Count = { day: string; what: string; level: string; detail: string; n: number };

/** Every anonymous total there is, in one place. Counters, not events: nothing here belongs to anyone. */
export class Tally extends DurableObject<Env> {
  private sql = this.ctx.storage.sql;
  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    this.sql.exec('CREATE TABLE IF NOT EXISTS tally (day TEXT NOT NULL, what TEXT NOT NULL, level TEXT NOT NULL, detail TEXT NOT NULL, n INTEGER NOT NULL, PRIMARY KEY (day, what, level, detail)) WITHOUT ROWID');
  }
  add(counts: Count[]) {
    for (const c of counts) this.sql.exec('INSERT INTO tally VALUES (?, ?, ?, ?, ?) ON CONFLICT DO UPDATE SET n = n + excluded.n', c.day, c.what, c.level, c.detail, c.n);
  }
  since(day: string): Count[] { return this.sql.exec<Count>('SELECT day, what, level, detail, n FROM tally WHERE day >= ?', day).toArray(); }
}

/** There is only one. */
export const tally = (env: Env) => env.TALLY.getByName('all');
