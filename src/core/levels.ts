import type { BoardSpec, Mode } from './game';
import { hash, randInt, rng } from './rng';
import { topology, type Dims, type ShapeId } from './topology';

export type LevelId = 'easy' | 'medium' | 'hard';
export const LEVELS: Record<LevelId, { name: string; dims: Dims; density: number }> = {
  easy: { name: 'Easy', dims: [5, 5, 5], density: 10 / 125 },
  medium: { name: 'Medium', dims: [7, 7, 7], density: 33 / 343 },
  hard: { name: 'Hard', dims: [10, 10, 10], density: 0.125 },
};

/** Shapes hold fewer cubes than their box, so mines follow density. */
export function levelSpec(level: LevelId, shape: ShapeId, mode: Mode, seed: number, noGuess: boolean): BoardSpec {
  const { dims, density } = LEVELS[level];
  return { shape, dims, mode, seed, noGuess, mines: Math.max(3, Math.round(topology(shape, dims).cells.length * density)) };
}

export interface Zone { id: string; name: string }
export const ZONES: Zone[] = [
  { id: 'small', name: 'Small ones' },
  { id: 'odd', name: 'Odd shapes' },
  { id: 'big', name: 'Bigger' },
  { id: 'dense', name: 'Thicker' },
  { id: 'last', name: 'The last four' },
];

export interface Mission {
  id: number;
  zone: string;
  name: string;
  spec: BoardSpec;
  /** Seconds for the third star. */
  par: number;
}

type Row = [zone: number, name: string, shape: ShapeId, dims: Dims, mines: number, mode?: Mode];
const ROWS: Row[] = [
  [0, 'Four cubed', 'block', [4, 4, 4], 4],
  [0, 'Slab', 'block', [7, 3, 7], 11],
  [0, 'Staircase', 'stairs', [5, 5, 5], 7],
  [0, 'Bomb squad', 'block', [5, 5, 5], 10, 'sweep'],
  [0, 'Picture frame', 'ring', [9, 3, 9], 13],

  [1, 'Hollow box', 'shell', [5, 5, 5], 12],
  [1, 'Giza', 'pyramid', [9, 5, 9], 17],
  [1, 'Junction', 'cross', [8, 8, 8], 24],
  [1, 'Wrecking ball', 'sphere', [7, 7, 7], 21, 'sweep'],
  [1, 'Doorway', 'arch', [9, 7, 4], 21],

  [2, 'Marble', 'sphere', [8, 8, 8], 32],
  [2, 'Corrugated', 'wave', [9, 8, 6], 28],
  [2, 'Red wire', 'block', [7, 7, 7], 40, 'sweep'],
  [2, 'Egg timer', 'hourglass', [8, 9, 8], 37],
  [2, 'Spinning top', 'spindle', [9, 9, 9], 32],

  [3, 'Rough diamond', 'diamond', [10, 10, 10], 44],
  [3, 'Strongbox', 'shell', [9, 9, 9], 56],
  [3, 'Chimney', 'block', [5, 16, 5], 38],
  [3, 'Doughnut', 'ring', [12, 5, 12], 52, 'sweep'],
  [3, 'Ziggurat', 'pyramid', [13, 7, 13], 66],

  [4, 'First aid', 'cross', [11, 11, 11], 62],
  [4, 'Small planet', 'sphere', [11, 11, 11], 104],
  [4, 'Blue wire', 'block', [9, 9, 9], 100, 'sweep'],
  [4, 'One thousand', 'block', [10, 10, 10], 140],
];

export const parFor = (cells: number, mines: number) => Math.round((8 + mines * 6 + cells * 0.25) / 10) * 10;

export const MISSIONS: Mission[] = ROWS.map(([zone, name, shape, dims, mines, mode = 'classic'], k) => ({
  id: k + 1, zone: ZONES[zone]!.id, name,
  spec: { shape, dims, mines, mode, seed: hash('mission-' + (k + 1)), noGuess: true },
  par: parFor(topology(shape, dims).cells.length, mines),
}));

const pad = (n: number) => String(n).padStart(2, '0');
export const dayKey = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

export interface Daily { day: string; name: string; spec: BoardSpec; start: number }

/** The week builds up: gentle on Monday, a proper fight on Sunday. */
export function daily(day: string): Daily {
  const seed = hash('daily-' + day);
  const r = rng(seed);
  const [y, m, d] = day.split('-').map(Number) as [number, number, number];
  const weekday = (new Date(Date.UTC(y, m - 1, d)).getUTCDay() + 6) % 7;
  const n = [5, 6, 6, 7, 7, 8, 9][weekday]!;
  const shapes: ShapeId[] = ['block', 'sphere', 'shell', 'cross', 'hourglass', 'pyramid', 'diamond', 'spindle', 'wave', 'stairs'];
  const shape = shapes[randInt(r, shapes.length)]!;
  const dims: Dims = shape === 'pyramid' ? [n + 2, Math.ceil(n / 2) + 1, n + 2] : shape === 'diamond' ? [n + 2, n + 2, n + 2] : [n, n, n];
  const topo = topology(shape, dims);
  const mines = Math.round(topo.cells.length * (0.085 + weekday * 0.006 + r() * 0.015));
  const mode: Mode = weekday === 2 || weekday === 5 ? 'sweep' : 'classic';
  return { day, name: day, spec: { shape, dims, mines, mode, seed, noGuess: true }, start: topo.cells[randInt(r, topo.cells.length)]! };
}
