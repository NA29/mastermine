import type { BoardSpec } from './game';
import { SHAPES, topology, type Dims } from './topology';
import { BOARD_VERSION } from './version';

/** A board and a time to beat, small enough for a link. */
export interface Challenge { spec: BoardSpec; start: number; seconds: number; name: string }

/** Names go on other people's screens: one short line of ordinary characters. */
export const cleanName = (s: unknown) =>
  typeof s === 'string' ? [...s.normalize('NFC').replace(/[^\p{L}\p{M}\p{N} ._'-]/gu, '').replace(/\s+/g, ' ').trim()].slice(0, 16).join('').trim() : '';

export function encode(c: Challenge): string {
  const { spec: s } = c;
  return [BOARD_VERSION, SHAPES.indexOf(s.shape), s.dims.join('-'), s.mines, s.mode === 'sweep' ? 'd' : 'c', s.noGuess ? 1 : 0,
    s.seed.toString(36), c.start.toString(36), Math.max(1, Math.round(c.seconds * 10)).toString(36), encodeURIComponent(c.name)].join('~');
}

/** Links get cut short, mistyped and tampered with. Anything odd is null, or 'old' when only the version is wrong. */
export function decode(text: string): Challenge | 'old' | null {
  const p = text.split('~');
  if (p.length !== 10) return null;
  if (!/^\d+$/.test(p[0]!)) return null;
  if (+p[0]! !== BOARD_VERSION) return 'old';
  const shape = SHAPES[+p[1]!];
  const dims = p[2]!.split('-').map(Number);
  const mines = +p[3]!, seed = parseInt(p[6]!, 36), start = parseInt(p[7]!, 36), tenths = parseInt(p[8]!, 36);
  if (!shape || dims.length !== 3 || !dims.every((d) => Number.isInteger(d) && d >= 3 && d <= 16) || dims.reduce((x, y) => x * y) > 1800) return null;
  if (!/^[cd]$/.test(p[4]!) || !/^[01]$/.test(p[5]!) || !(seed >= 0 && seed < 2 ** 32) || !(tenths > 0 && tenths < 1e7)) return null;
  const topo = topology(shape, dims as unknown as Dims);
  if (!topo.present[start] || topo.cells.length < 12 || !(Number.isInteger(mines) && mines >= 1 && mines <= topo.cells.length * 0.25)) return null;
  let name = '';
  try { name = cleanName(decodeURIComponent(p[9]!)); } catch { /* a broken name is no name */ }
  return { spec: { shape, dims: dims as unknown as Dims, mines, mode: p[4] === 'd' ? 'sweep' : 'classic', seed, noGuess: p[5] === '1' }, start, seconds: tenths / 10, name };
}
