import type { BoardSpec, Mode } from '../core/game';
import type { LevelId } from '../core/levels';
import type { Step } from '../core/replay';
import type { ShapeId } from '../core/topology';

/* What the game and its server say to each other. */

export interface Row { place: number; name: string; ms: number; you: boolean }
export interface DayBoard {
  day: string;
  tried: number;
  cleared: number;
  rows: Row[];
  you: { place: number; ms: number; name: string } | null;
  /** Whether this player's one counted try is still to come, under way or over. */
  state: 'new' | 'open' | 'done' | 'spent';
}

export interface Block { level: LevelId; shape: ShapeId; mode: Mode }
export interface Racer {
  id: number;
  name: string;
  host: boolean;
  ready: boolean;
  here: boolean;
  /** In the race under way, rather than waiting for the next. */
  racing: boolean;
  progress: number;
  ms: number | null;
  wins: number;
}
export type Phase = 'lobby' | 'lay' | 'run' | 'over';
export type FromRoom =
  | { t: 'room'; you: number; phase: Phase; block: Block; players: Racer[] }
  /** n: which race this is. in: milliseconds until it starts, negative when under way. steps: what the server has of yours. */
  | { t: 'go'; n: number; spec: BoardSpec; start: number; mines: number[]; in: number; steps: Step[] }
  | { t: 'at'; id: number; progress: number; ms: number | null }
  | { t: 'pong' }
  | { t: 'bad'; why: 'gone' | 'full' | 'started' };
export type ToRoom =
  | { t: 'hi'; name: string; token: string }
  | { t: 'set'; block: Block }
  | { t: 'ready'; on: boolean }
  | { t: 'start' }
  | { t: 'step'; n: number; k: number; s: Step }
  | { t: 'again' }
  | { t: 'ping' };

export const CODE = /^[23456789ABCDEFGHJKMNPQRSTUVWXYZ]{6}$/;
export const PENALTY = 10_000;

export const COUNTED = ['start', 'won', 'lost', 'left', 'back'] as const;
export const COUNT_LEVELS = ['easy', 'medium', 'hard', 'custom', 'mission', 'daily', 'challenge', 'race', 'tutorial'] as const;
/** Where a visit came from. A friend is a link to a race or a challenge. */
export const SOURCES = ['direct', 'friend', 'google', 'search', 'reddit', 'hackernews', 'itch', 'github', 'youtube', 'social', 'other'] as const;
/** The game did not run: no 3D graphics on this device, or a fault in the game. */
export const BREAKS = ['graphics', 'crash'] as const;
export interface Pulse {
  games: { what: (typeof COUNTED)[number]; level: (typeof COUNT_LEVELS)[number]; tenth: number }[];
  visit?: { back: boolean; touch: boolean; from: (typeof SOURCES)[number] };
  /** What somebody new began with, on the day they first came. */
  first?: (typeof COUNT_LEVELS)[number];
  broke?: (typeof BREAKS)[number];
}
