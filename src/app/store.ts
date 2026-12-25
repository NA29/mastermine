import type { Saved } from '../core/game';
import type { ThemeId } from '../render/themes';

export interface Settings {
  theme: ThemeId | 'auto';
  volume: number;
  scroll: 'auto' | 'orbit' | 'zoom';
  invert: boolean;
  sensitivity: number;
  noGuess: boolean;
  plainNumbers: boolean;
  haptics: boolean;
  motion: 'auto' | 'full' | 'reduced';
}
export const DEFAULTS: Settings = {
  theme: 'auto', volume: 0.8, scroll: 'auto', invert: false, sensitivity: 1,
  noGuess: true, plainNumbers: false, haptics: true, motion: 'auto',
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

export interface SavedRun { run: RunKind; game: Saved; seconds: number; hints: number; rewinds: number }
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
export function readRaw<T>(key: string): T | null {
  try { return JSON.parse(localStorage.getItem(PREFIX + key) ?? 'null') as T | null; } catch { return null; }
}
export function write(key: string, value: unknown) {
  try {
    if (value === null) localStorage.removeItem(PREFIX + key);
    else localStorage.setItem(PREFIX + key, JSON.stringify(value));
  } catch { /* private mode or full: play on without saving */ }
}
