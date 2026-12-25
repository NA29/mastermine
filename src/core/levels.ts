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

export interface Zone { id: string; name: string; depth: string }
export const ZONES: Zone[] = [
  { id: 'sunlight', name: 'Sunlight', depth: '0 to 200 m' },
  { id: 'twilight', name: 'Twilight', depth: '200 to 1,000 m' },
  { id: 'midnight', name: 'Midnight', depth: '1,000 to 4,000 m' },
  { id: 'abyss', name: 'Abyss', depth: '4,000 to 6,000 m' },
  { id: 'trench', name: 'Trench', depth: '6,000 m and below' },
];

export interface Stop {
  id: number;
  zone: string;
  name: string;
  spec: BoardSpec;
  /** Seconds for the third star. */
  par: number;
}

type Row = [zone: number, name: string, shape: ShapeId, dims: Dims, mines: number, mode?: Mode];
const ROWS: Row[] = [
  [0, 'First breath', 'block', [4, 4, 4], 4],
  [0, 'Sandbar', 'block', [7, 3, 7], 11],
  [0, 'Stepping stones', 'stairs', [5, 5, 5], 7],
  [0, 'Loose cargo', 'block', [5, 5, 5], 10, 'sweep'],
  [0, 'Tide pool', 'ring', [9, 3, 9], 13],

  [1, 'Bell jar', 'shell', [5, 5, 5], 12],
  [1, 'Sea mount', 'pyramid', [9, 5, 9], 17],
  [1, 'Crossed currents', 'cross', [8, 8, 8], 24],
  [1, 'Chain reaction', 'sphere', [7, 7, 7], 21, 'sweep'],
  [1, 'Drowned gate', 'arch', [9, 7, 4], 21],

  [2, 'Bathysphere', 'sphere', [8, 8, 8], 32],
  [2, 'Rogue wave', 'wave', [9, 8, 6], 28],
  [2, 'Undertow', 'block', [7, 7, 7], 40, 'sweep'],
  [2, 'Hourglass', 'hourglass', [8, 9, 8], 37],
  [2, 'Sunken temple', 'spindle', [9, 9, 9], 32],

  [3, 'Black diamond', 'diamond', [10, 10, 10], 44],
  [3, 'Pressure hull', 'shell', [9, 9, 9], 56],
  [3, 'Long descent', 'block', [5, 16, 5], 44],
  [3, 'Drift net', 'ring', [12, 5, 12], 52, 'sweep'],
  [3, 'Ziggurat', 'pyramid', [13, 7, 13], 66],

  [4, 'Great cross', 'cross', [11, 11, 11], 70],
  [4, 'Leviathan', 'sphere', [11, 11, 11], 104],
  [4, 'Minefield', 'block', [9, 9, 9], 100, 'sweep'],
  [4, 'Challenger Deep', 'block', [10, 10, 10], 140],
];

export const parFor = (cells: number, mines: number) => Math.round((8 + mines * 6 + cells * 0.25) / 10) * 10;

export const STOPS: Stop[] = ROWS.map(([zone, name, shape, dims, mines, mode = 'classic'], k) => ({
  id: k + 1, zone: ZONES[zone]!.id, name,
  spec: { shape, dims, mines, mode, seed: hash('fathom-stop-' + (k + 1)), noGuess: true },
  par: parFor(topology(shape, dims).cells.length, mines),
}));

const pad = (n: number) => String(n).padStart(2, '0');
export const dayKey = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

export interface Daily { day: string; name: string; spec: BoardSpec; start: number }

/** The week builds up: gentle on Monday, a proper dive on Sunday. */
export function daily(day: string): Daily {
  const seed = hash('fathom-daily-' + day);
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
