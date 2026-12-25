import type { CubeId, ThemeId } from '../render/themes';
import type { Log } from './store';

export type RewardId = `theme:${ThemeId}` | `cubes:${CubeId}`;
export interface Reward { id: RewardId; need: number; have: (l: Log) => number }

const wins = (l: Log, only: RegExp = /./) => Object.entries(l.entries).reduce((n, [k, e]) => n + (only.test(k) ? e.won : 0), 0);
/** A best time only exists for wins without help. */
const alone = (l: Log, only: RegExp) => +Object.entries(l.entries).some(([k, e]) => only.test(k) && e.best !== null);

/** What is earned follows from the log alone, so it can never be lost, and it travels with a synced one. */
export const REWARDS: Reward[] = [
  { id: 'cubes:crate', need: 5, have: (l) => wins(l) },
  { id: 'theme:paper', need: 8, have: (l) => Object.keys(l.stars).length },
  { id: 'cubes:steel', need: 1, have: (l) => alone(l, /^medium /) },
  { id: 'theme:desert', need: 7, have: (l) => Object.keys(l.dailies).length },
  { id: 'cubes:ice', need: 30, have: (l) => Object.values(l.stars).reduce((a, b) => a + b, 0) },
  { id: 'theme:radar', need: 1, have: (l) => alone(l, /^hard /) },
];
export const reward = (id: string) => REWARDS.find((r) => r.id === id);
export const earned = (id: string, l: Log) => { const r = reward(id); return !r || r.have(l) >= r.need; };
export const newly = (before: Log, after: Log) => REWARDS.filter((r) => r.have(before) < r.need && r.have(after) >= r.need).map((r) => r.id);
