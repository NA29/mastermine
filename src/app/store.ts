import type { Saved } from '../core/game';
import { MISSIONS } from '../core/levels';
import { SHAPES } from '../core/topology';
import { THEMES, type ThemeId } from '../render/themes';

export interface Settings {
  theme: ThemeId | 'auto';
  volume: number;
  scroll: 'auto' | 'orbit' | 'zoom';
  invert: boolean;
  sensitivity: number;
  noGuess: boolean;
  plainNumbers: boolean;
  /** A click on a number isolates it, instead of only lighting up what it touches. */
  zoomNumbers: boolean;
  haptics: boolean;
  motion: 'auto' | 'full' | 'reduced';
}
export const DEFAULTS: Settings = {
  theme: 'auto', volume: 0.8, scroll: 'auto', invert: false, sensitivity: 1,
  noGuess: true, plainNumbers: false, zoomNumbers: false, haptics: true, motion: 'auto',
};

export interface Entry { played: number; won: number; best: number | null; streak: number; bestStreak: number }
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
  | { kind: 'free'; key: string; label: string }
  | { kind: 'daily'; day: string }
  | { kind: 'mission'; id: number }
  | { kind: 'tutorial' };

export interface SavedRun {
  run: RunKind; game: Saved; seconds: number; hints: number; rewinds: number;
  /** What a lost and rewound game already added to the stats. */
  logged?: { seconds: number; cubes: number };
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

/** Storage may have been edited, truncated or written by another version. Keep only what makes sense. */
export function readLog(): Log {
  const v: unknown = readRaw('log');
  const out = structuredClone(EMPTY_LOG);
  if (!isObject(v)) return out;
  for (const k of ['seconds', 'cubes', 'mines'] as const) if (isCount(v[k])) out[k] = v[k];
  if (isObject(v.entries))
    for (const [k, e] of Object.entries(v.entries))
      if (isObject(e) && [e.played, e.won, e.streak, e.bestStreak].every(isCount) && (e.best === null || isCount(e.best))) out.entries[k] = e as unknown as Entry;
  if (isObject(v.stars)) for (const [k, n] of Object.entries(v.stars)) if (isCount(+k) && isCount(n)) out.stars[+k] = Math.min(3, n);
  if (isObject(v.dailies)) for (const [k, d] of Object.entries(v.dailies)) if (isObject(d) && isCount(d.time)) out.dailies[k] = { time: d.time, clean: !!d.clean };
  return out;
}
export function readRun(key: 'run' | 'run-daily'): SavedRun | null {
  const v: unknown = readRaw(key);
  if (!isObject(v) || !isObject(v.run) || !isObject(v.game) || !isObject(v.game.spec) || !isCount(v.seconds)) return null;
  const { run } = v;
  const known = run.kind === 'free' ? typeof run.label === 'string' && typeof run.key === 'string'
    : run.kind === 'daily' ? typeof run.day === 'string' : run.kind === 'mission' && MISSIONS.some((m) => m.id === run.id);
  return known ? { ...(v as unknown as SavedRun), hints: isCount(v.hints) ? v.hints : 0, rewinds: isCount(v.rewinds) ? v.rewinds : 0 } : null;
}
export const onStorage = (f: (key: string) => void) => addEventListener('storage', (e) => { if (e.key?.startsWith(PREFIX)) f(e.key.slice(PREFIX.length)); });
