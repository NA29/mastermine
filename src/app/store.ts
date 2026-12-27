import type { BoardSpec, Saved } from '../core/game';
import { MISSIONS } from '../core/levels';
import { isStep, MAX_STEPS, type Step } from '../core/replay';
import { SHAPES } from '../core/topology';
import { isLang, type Lang } from '../i18n';
import { cleanName } from '../core/challenge';
import { CUBES, THEMES, type CubeId, type ThemeId } from '../render/themes';

export interface Settings {
  theme: ThemeId | 'auto';
  cubes: CubeId;
  lang: Lang | 'auto';
  /** The name other players see. Optional. */
  nick: string;
  /** Show how far ahead of the best win the player is. */
  pace: boolean;
  /** Add to the anonymous counts. */
  share: boolean;
  volume: number;
  scroll: 'auto' | 'orbit' | 'zoom';
  invert: boolean;
  sensitivity: number;
  noGuess: boolean;
  plainNumbers: boolean;
  /** The next new game comes with help. Otherwise it is competitive. */
  easy: boolean;
  /** Pointing at a number lights up what it touches. */
  highlight: boolean;
  /** A number with all its flags opens the rest around it: never, when clicked, or as soon as the last flag is placed. */
  around: 'off' | 'click' | 'flag';
  /** Numbers go once every cube around them is open or flagged. */
  tidy: boolean;
  /** A click on a number isolates it, instead of only lighting up what it touches. */
  zoomNumbers: boolean;
  haptics: boolean;
  motion: 'auto' | 'full' | 'reduced';
}
export const DEFAULTS: Settings = {
  theme: 'auto', cubes: 'keys', lang: 'auto', nick: '', pace: true, share: true, volume: 0.8, scroll: 'auto', invert: false, sensitivity: 1,
  noGuess: true, plainNumbers: false, easy: false, highlight: false, around: 'off', tidy: true, zoomNumbers: false, haptics: true, motion: 'auto',
};

export interface Entry {
  played: number; won: number; best: number | null; streak: number; bestStreak: number;
  /** Fewest possible clicks per second, best win. */
  speed?: number;
  /** Fewest possible clicks over clicks made, best win. */
  thrift?: number;
  /** Seconds the best win took to reach every twentieth of the block. */
  pace?: number[];
  /** When it was last played. */
  at?: number;
}
export interface Log {
  entries: Record<string, Entry>;
  seconds: number;
  cubes: number;
  mines: number;
  /** Flags earned per mission, 1 to 3. */
  stars: Record<number, number>;
  dailies: Record<string, { time: number; clean: boolean }>;
}
export const EMPTY_LOG: Log = { entries: {}, seconds: 0, cubes: 0, mines: 0, stars: {}, dailies: {} };

export type RunKind =
  | { kind: 'free'; key: string }
  /** ticket: the server's receipt for a try that counts for the leaderboard. */
  | { kind: 'daily'; day: string; ticket?: string }
  | { kind: 'mission'; id: number }
  | { kind: 'challenge'; seconds: number; name: string; start: number }
  | { kind: 'race' }
  | { kind: 'tutorial' };

export interface SavedRun {
  run: RunKind; game: Saved; seconds: number; hints: number; rewinds: number;
  /** Numbers lit up or opened cubes at some point. */
  helped?: boolean;
  /** What a lost and rewound game already added to the stats. */
  logged?: { seconds: number; cubes: number };
  /** Every move so far, and when the first cube opened. Missing from games saved by older versions. */
  steps?: Step[]; began?: number;
  /** The board as it was asked for, which is what makes the same mines again. */
  origin?: { spec: BoardSpec; start: number };
  /** Fewest clicks that clear it, worked out before anything was defused. */
  fewest?: number;
  /** Seconds taken to reach every twentieth of the block. */
  pace?: number[];
  /** How far it was, in tenths, when it was last counted as left. */
  left?: number;
}
export interface LastGame { level: string; shape: string; mode: string; dims: [number, number, number]; mines: number }

const PREFIX = 'determine.';

/** Storage can be missing, full or hold anything. None of that may stop the game. */
export function read<T extends object>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(PREFIX + key);
    const v: unknown = raw ? JSON.parse(raw) : null;
    if (!v || typeof v !== 'object') return structuredClone(fallback);
    const out = structuredClone(fallback) as Record<string, unknown>;
    for (const [k, x] of Object.entries(v)) if (!(k in out) || out[k] === null || typeof out[k] === typeof x) out[k] = x;
    return out as T;
  } catch { return structuredClone(fallback); }
}
export function readText(key: string): string | null {
  try { return localStorage.getItem(PREFIX + key); } catch { return null; }
}
export function readRaw<T>(key: string): T | null {
  try { return JSON.parse(readText(key) ?? 'null') as T | null; } catch { return null; }
}
export function write(key: string, value: unknown) {
  try {
    if (value === null) localStorage.removeItem(PREFIX + key);
    else localStorage.setItem(PREFIX + key, JSON.stringify(value));
  } catch { /* private mode or full: play on without saving */ }
}

const isObject = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);
const isCount = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v) && v >= 0;

export function readSettings(): Settings {
  const s = read('settings', DEFAULTS);
  const within = (v: number, lo: number, hi: number, or: number) => (v >= lo && v <= hi ? v : or);
  return {
    ...s, theme: s.theme !== 'auto' && Object.hasOwn(THEMES, s.theme) ? s.theme : 'auto',
    cubes: CUBES.find((c) => c === s.cubes) ?? 'keys', lang: isLang(s.lang) ? s.lang : 'auto', nick: cleanName(s.nick),
    around: s.around === 'click' || s.around === 'flag' ? s.around : 'off',
    volume: within(s.volume, 0, 1, DEFAULTS.volume), sensitivity: within(s.sensitivity, 0.1, 5, DEFAULTS.sensitivity),
  };
}
/** The last block that was set up, or null if it makes no sense. */
export function readLast(): LastGame | null {
  const v: unknown = readRaw('last');
  if (!isObject(v) || !SHAPES.some((s) => s === v.shape) || !isCount(v.mines) || typeof v.level !== 'string') return null;
  const { dims } = v;
  if (!Array.isArray(dims) || dims.length !== 3 || !dims.every((d) => Number.isInteger(d) && d >= 4 && d <= 12)) return null;
  return v as unknown as LastGame;
}

/** "easy block classic" or "custom block 6x6x6 22 classic", with " strict" after it for competitive games. */
export function isBlockKey(k: unknown): k is string {
  const m = typeof k === 'string' && /^(?:(?:easy|medium|hard) (\w+)|custom (\w+) \d+x\d+x\d+ \d+) (?:classic|sweep)(?: strict)?$/.exec(k);
  return !!m && SHAPES.some((s) => s === (m[1] ?? m[2]));
}

/** Storage may have been edited, truncated or written by another version. Keep only what makes sense. */
export const readLog = () => cleanLog(readRaw('log'));
/** The logs of the player's other devices, as last heard from the server. */
export const readOthers = (): Log[] => { const v: unknown = readRaw('others'); return Array.isArray(v) ? v.slice(0, 20).map(cleanLog) : []; };
export function cleanLog(v: unknown): Log {
  const out = structuredClone(EMPTY_LOG);
  if (!isObject(v)) return out;
  for (const k of ['seconds', 'cubes', 'mines'] as const) if (isCount(v[k])) out[k] = v[k];
  if (isObject(v.entries))
    for (const [k, e] of Object.entries(v.entries))
      if (isObject(e) && [e.played, e.won, e.streak, e.bestStreak].every(isCount) && (e.best === null || isCount(e.best))) {
        const { played, won, best, streak, bestStreak } = e as unknown as Entry;
        const x: Entry = { played, won, best, streak, bestStreak };
        for (const f of ['speed', 'thrift', 'at'] as const) if (isCount(e[f])) x[f] = e[f];
        if (Array.isArray(e.pace) && e.pace.length === 20 && e.pace.every(isCount)) x.pace = e.pace;
        out.entries[k] = x;
      }
  if (isObject(v.stars)) for (const [k, n] of Object.entries(v.stars)) if (isCount(+k) && isCount(n)) out.stars[+k] = Math.min(3, n);
  if (isObject(v.dailies)) for (const [k, d] of Object.entries(v.dailies)) if (isObject(d) && isCount(d.time)) out.dailies[k] = { time: d.time, clean: !!d.clean };
  return out;
}
export function readRun(key: 'run' | 'run-daily'): SavedRun | null {
  const v: unknown = readRaw(key);
  if (!isObject(v) || !isObject(v.run) || !isObject(v.game) || !isObject(v.game.spec) || !isCount(v.seconds)) return null;
  const { run } = v;
  const known = run.kind === 'free' ? isBlockKey(run.key)
    : run.kind === 'daily' ? typeof run.day === 'string'
    : run.kind === 'challenge' ? isCount(run.seconds) && isCount(run.start) && typeof run.name === 'string'
    : run.kind === 'mission' && MISSIONS.some((m) => m.id === run.id);
  if (!known) return null;
  const out = { ...(v as unknown as SavedRun), hints: isCount(v.hints) ? v.hints : 0, rewinds: isCount(v.rewinds) ? v.rewinds : 0 };
  // Without a sound record of its moves a game can still be played, just not ranked or sent to anyone.
  const { origin } = v;
  if (!Array.isArray(v.steps) || v.steps.length > MAX_STEPS || !v.steps.every(isStep) || !isCount(v.began) || !isObject(origin) || !isObject(origin.spec) || !isCount(origin.start)) {
    delete out.steps; delete out.began; delete out.origin; delete out.pace;
  }
  if (!Array.isArray(out.pace) || !out.pace.every(isCount)) delete out.pace;
  if (!isCount(out.fewest)) delete out.fewest;
  if (!isCount(out.left)) delete out.left;
  return out;
}
export const onStorage = (f: (key: string) => void) => addEventListener('storage', (e) => { if (e.key?.startsWith(PREFIX)) f(e.key.slice(PREFIX.length)); });
