import { DurableObject } from 'cloudflare:workers';
import type { BoardSpec } from '../src/core/game';
import { generate } from '../src/core/generator';
import { daily } from '../src/core/levels';
import { MAX_STEPS, byNumber, isStep, replay, type Step } from '../src/core/replay';
import { topology } from '../src/core/topology';
import type { OwnerBoard } from '../src/admin/wire';
import type { DayBoard } from '../src/online/wire';
import { random, type Env } from './http';

const HOUR = 3_600_000;
export const DAY = 24 * HOUR;
/** How long a day's board is kept. */
export const KEEP = 60 * DAY;
/** What a slow connection may add between the first cube opening here and there. */
const GRACE = 4000;
/** Nobody makes a whole game's moves faster than this. */
const QUICKEST = 70;

/** When this day begins in UTC, or null if there is no such day. */
export function begins(day: string) {
  const from = /^\d{4}-\d{2}-\d{2}$/.test(day) ? Date.parse(day + 'T00:00:00Z') : NaN;
  // 30 February would quietly become 2 March.
  return Number.isFinite(from) && new Date(from).toISOString().startsWith(day) ? from : null;
}
/** A date is today somewhere on Earth, from UTC+14 to UTC-12. */
export function current(day: string, now = Date.now(), late = 0) {
  const from = begins(day);
  return from !== null && now >= from - 14 * HOUR && now <= from + 36 * HOUR + late;
}

type Try = { id: number; player: string; ticket: string; begun: number; name: string; ms: number | null; spent: number };

/** One day's leaderboard. Everything about that day happens here, in order. */
export class DailyBoard extends DurableObject<Env> {
  private sql = this.ctx.storage.sql;
  /** Not in the constructor: the owner looking at a day nobody played should not leave an empty board behind for good. */
  private tables() {
    this.sql.exec(`CREATE TABLE IF NOT EXISTS tries (player TEXT PRIMARY KEY, ticket TEXT NOT NULL, begun INTEGER NOT NULL, name TEXT NOT NULL DEFAULT '', ms INTEGER, spent INTEGER NOT NULL DEFAULT 0);
      CREATE INDEX IF NOT EXISTS quickest ON tries (ms) WHERE ms IS NOT NULL;
      CREATE TABLE IF NOT EXISTS laid (spec TEXT NOT NULL, start INTEGER NOT NULL, mines TEXT NOT NULL)`);
  }
  override async alarm() { await this.ctx.storage.deleteAll(); }

  private mine(player: string) { return this.sql.exec<Try>('SELECT rowid AS id, * FROM tries WHERE player = ?', player).toArray()[0]; }

  private counts() { return this.sql.exec<{ tried: number; cleared: number }>('SELECT count(*) tried, count(ms) cleared FROM tries').one(); }
  private top() {
    const top = this.sql.exec<Try>('SELECT rowid AS id, * FROM tries WHERE ms IS NOT NULL ORDER BY ms, begun LIMIT 50').toArray();
    let place = 0;
    return top.map((x, k) => { if (!k || x.ms !== top[k - 1]!.ms) place = k + 1; return { ...x, ms: x.ms!, place }; });
  }

  /** The mines of the day, worked out once. */
  private laid(day: string): { spec: BoardSpec; start: number; mines: number[] } {
    const had = this.sql.exec<{ spec: string; start: number; mines: string }>('SELECT * FROM laid').toArray()[0];
    if (had) return { spec: JSON.parse(had.spec), start: had.start, mines: JSON.parse(had.mines) };
    const { spec, start } = daily(day);
    const { mines } = generate(topology(spec.shape, spec.dims), spec, start);
    this.sql.exec('INSERT INTO laid VALUES (?, ?, ?)', JSON.stringify(spec), start, JSON.stringify(mines));
    return { spec, start, mines };
  }

  async start(day: string, player: string, name: string): Promise<{ ticket: string } | { refused: 'used' }> {
    this.tables();
    if (this.mine(player)) return { refused: 'used' };
    if (!(await this.ctx.storage.getAlarm())) await this.ctx.storage.setAlarm(Date.parse(day + 'T00:00:00Z') + KEEP);
    const ticket = random();
    this.sql.exec('INSERT INTO tries (player, ticket, begun, name) VALUES (?, ?, ?, ?)', player, ticket, Date.now(), name);
    return { ticket };
  }

  /** The try is over, one way or the other. A win is played again from its moves before it counts. */
  finish(day: string, player: string, ticket: string, steps: unknown): { ok: true } | { refused: 'ticket' | 'moves' | 'help' | 'speed' | 'clock' } {
    this.tables();
    const now = Date.now(), t = this.mine(player);
    if (!t || t.ticket !== ticket || t.spent) return { refused: 'ticket' };
    this.sql.exec('UPDATE tries SET spent = 1 WHERE player = ?', player);
    if (!Array.isArray(steps) || !steps.length || steps.length > MAX_STEPS || !steps.every(isStep)) return { refused: 'moves' };
    const { spec, start, mines } = this.laid(day);
    const played = replay(spec, mines, start, steps as Step[]);
    if (!played) return { refused: 'moves' };
    if (!played.won) return { ok: true };
    if (!played.clean || (steps as Step[]).some(byNumber)) return { refused: 'help' };
    if (played.ms < played.moves * QUICKEST) return { refused: 'speed' };
    // Moves cannot have taken longer than the time there was. This makes even a program wait as long as it claims.
    if (played.ms > now - t.begun + GRACE) return { refused: 'clock' };
    this.sql.exec('UPDATE tries SET ms = ? WHERE player = ?', Math.max(played.ms, now - t.begun - GRACE), player);
    return { ok: true };
  }

  rename(player: string, name: string) { this.tables(); this.sql.exec('UPDATE tries SET name = ? WHERE player = ?', name, player); }

  board(day: string, player: string): DayBoard {
    this.tables();
    const rows = this.top().map(({ place, name, ms, player: p }) => ({ place, name, ms, you: p === player }));
    const t = this.mine(player);
    const you = t?.ms != null ? { place: this.sql.exec<{ n: number }>('SELECT count(*) n FROM tries WHERE ms < ?', t.ms).one().n + 1, ms: t.ms, name: t.name } : null;
    return { day, ...this.counts(), rows, you, state: !t ? 'new' : you ? 'done' : t.spent ? 'spent' : 'open' };
  }

  private get empty() { return !this.sql.exec("SELECT 1 FROM sqlite_master WHERE name = 'tries'").toArray().length; }
  /** For the owner: the same places, with something to point at. */
  owner(): Omit<OwnerBoard, 'day'> {
    if (this.empty) return { tried: 0, cleared: 0, rows: [] };
    return { ...this.counts(), rows: this.top().map(({ id, place, name, ms }) => ({ id, place, name, ms })) };
  }
  /** For the owner: take a name off the board, or the time as well. */
  strike(id: number, whole: boolean) {
    if (this.empty) return 0;
    return this.sql.exec(whole ? "UPDATE tries SET ms = NULL, name = '' WHERE rowid = ? AND ms IS NOT NULL RETURNING rowid" : "UPDATE tries SET name = '' WHERE rowid = ? AND name <> '' RETURNING rowid", id).toArray().length;
  }
}
