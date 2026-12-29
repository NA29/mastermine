import { DurableObject } from 'cloudflare:workers';
import type { Count } from '../src/admin/wire';
import type { Env } from './http';

/** How many sites one day can name, and how many the owner's page is told of. It has the number of visits to work out the rest. */
const SITES = 300, TOLD = 200;

/** Every anonymous total there is, in one place. Counters, not events: nothing here belongs to anyone. */
export class Tally extends DurableObject<Env> {
  private sql = this.ctx.storage.sql;
  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    this.sql.exec('CREATE TABLE IF NOT EXISTS tally (day TEXT NOT NULL, what TEXT NOT NULL, level TEXT NOT NULL, detail TEXT NOT NULL, n INTEGER NOT NULL, PRIMARY KEY (day, what, level, detail)) WITHOUT ROWID');
  }
  add(counts: Count[]) {
    for (const c of counts) {
      // Names of sites come from outside. Somebody making them up cannot fill the table.
      if (c.what === 'from' && this.sql.exec<{ n: number }>("SELECT count(*) n FROM tally WHERE day = ? AND what = 'from' AND detail <> ?", c.day, c.detail).one().n >= SITES) c.detail = 'other';
      this.sql.exec('INSERT INTO tally VALUES (?, ?, ?, ?, ?) ON CONFLICT DO UPDATE SET n = n + excluded.n', c.day, c.what, c.level, c.detail, c.n);
    }
  }
  /** The totals from this day on, those of a period before it that are compared, and the first day there ever was one. */
  since(day: string, earlier: string): { first: string | null; rows: Count[] } {
    const { first } = this.sql.exec<{ first: string | null }>('SELECT min(day) first FROM tally').one();
    return { first, rows: this.sql.exec<Count & Record<string, SqlStorageValue>>(`SELECT day, what, level, detail, n FROM tally WHERE (day >= ?1 AND what <> 'from') OR (day >= ?2 AND day < ?1 AND what IN ('visit', 'start', 'time'))
      UNION ALL SELECT * FROM (SELECT max(day), what, level, detail, sum(n) n FROM tally WHERE day >= ?1 AND what = 'from' GROUP BY what, level, detail ORDER BY n DESC LIMIT ${TOLD})`, day, earlier).toArray() };
  }
}

/** There is only one. */
export const tally = (env: Env) => env.TALLY.getByName('all');
