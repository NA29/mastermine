import type { BoardSpec, Mode } from './game';
import { hash, randInt, rng } from './rng';
import { topology, type Dims, type ShapeId } from './topology';

export type LevelId = 'easy' | 'medium' | 'hard';
export const LEVELS: Record<LevelId, { dims: Dims; density: number }> = {
  easy: { dims: [5, 5, 5], density: 10 / 125 },
  medium: { dims: [7, 7, 7], density: 33 / 343 },
  hard: { dims: [10, 10, 10], density: 0.099 },
};

/** Shapes hold fewer cubes than their box, so mines follow density. */
export function levelSpec(level: LevelId, shape: ShapeId, mode: Mode, seed: number, noGuess: boolean): BoardSpec {
  const { dims, density } = LEVELS[level];
  return { shape, dims, mode, seed, noGuess, mines: Math.max(3, Math.round(topology(shape, dims).cells.length * density)) };
}

/** Mission and zone names are texts, so they live in `words.ts` under `m1` to `m24` and these. */
export const ZONES = ['zSmall', 'zOdd', 'zBig', 'zDense', 'zLast'] as const;

export interface Mission {
  id: number;
  zone: (typeof ZONES)[number];
  spec: BoardSpec;
  /** Seconds for the third star. */
  par: number;
}

type Row = [zone: number, shape: ShapeId, dims: Dims, mines: number, mode?: Mode];
const ROWS: Row[] = [
  [0, 'block', [4, 4, 4], 4],
  [0, 'block', [7, 3, 7], 11],
  [0, 'stairs', [5, 5, 5], 7],
  [0, 'block', [5, 5, 5], 10, 'sweep'],
  [0, 'ring', [9, 3, 9], 13],

  [1, 'shell', [5, 5, 5], 12],
  [1, 'pyramid', [9, 5, 9], 17],
  [1, 'cross', [8, 8, 8], 24],
  [1, 'sphere', [7, 7, 7], 21, 'sweep'],
  [1, 'arch', [9, 7, 4], 21],

  [2, 'sphere', [8, 8, 8], 32],
  [2, 'wave', [9, 8, 6], 28],
  [2, 'block', [7, 7, 7], 40, 'sweep'],
  [2, 'hourglass', [8, 9, 8], 37],
  [2, 'mushroom', [9, 9, 9], 32],

  [3, 'diamond', [10, 10, 10], 44],
  [3, 'shell', [9, 9, 9], 56],
  [3, 'block', [5, 16, 5], 38],
  [3, 'ring', [12, 5, 12], 52, 'sweep'],
  [3, 'pyramid', [13, 7, 13], 66],

  [4, 'cross', [11, 11, 11], 62],
  [4, 'sphere', [11, 11, 11], 104],
  [4, 'block', [9, 9, 9], 100, 'sweep'],
  [4, 'block', [10, 10, 10], 140],
];

export const parFor = (cells: number, mines: number) => Math.round((8 + mines * 6 + cells * 0.25) / 10) * 10;

export const MISSIONS: Mission[] = ROWS.map(([zone, shape, dims, mines, mode = 'classic'], k) => ({
  id: k + 1, zone: ZONES[zone]!,
  spec: { shape, dims, mines, mode, seed: hash('mission-' + (k + 1)), noGuess: true },
  par: parFor(topology(shape, dims).cells.length, mines),
}));

const pad = (n: number) => String(n).padStart(2, '0');
export const dayKey = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

export interface Daily { day: string; spec: BoardSpec; start: number }

/** The week builds up: gentle on Monday, a proper fight on Sunday. */
export function daily(day: string): Daily {
  const seed = hash('daily-' + day);
  const r = rng(seed);
  const [y, m, d] = day.split('-').map(Number) as [number, number, number];
  const weekday = (new Date(Date.UTC(y, m - 1, d)).getUTCDay() + 6) % 7;
  const n = [5, 6, 6, 7, 7, 8, 9][weekday]!;
  const shapes: ShapeId[] = ['block', 'sphere', 'shell', 'cross', 'hourglass', 'pyramid', 'diamond', 'mushroom', 'wave', 'stairs'];
  const shape = shapes[randInt(r, shapes.length)]!;
  const dims: Dims = shape === 'pyramid' ? [n + 2, Math.ceil(n / 2) + 1, n + 2] : shape === 'diamond' ? [n + 2, n + 2, n + 2] : [n, n, n];
  const topo = topology(shape, dims);
  const mines = Math.round(topo.cells.length * (0.085 + weekday * 0.006 + r() * 0.015));
  const mode: Mode = weekday === 2 || weekday === 5 ? 'sweep' : 'classic';
  return { day, spec: { shape, dims, mines, mode, seed, noGuess: true }, start: topo.cells[randInt(r, topo.cells.length)]! };
}
