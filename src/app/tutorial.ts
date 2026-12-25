import { FLAGGED, type BoardSpec, type Game } from '../core/game';
import type { Tone } from '../render/stage';

export type Pointer = 'mouse' | 'trackpad' | 'touch';

export interface Goal { cells: number[]; because: number[]; tone: Tone }
export interface Lesson {
  title: string;
  text: (p: Pointer) => string;
  /** Only the number being pointed at will do. */
  strict?: boolean;
  goal?: (g: Game) => Goal | null;
  done: (g: Game, asked: number, orbited: boolean) => boolean;
}

export const TUTORIAL_START = 63;
const click = (p: Pointer) => (p === 'touch' ? 'Tap' : 'Click');

const settled = (g: Game) => g.topo.cells.filter((c) => g.canMarkAll(c)).sort((a, b) => g.values[a]! - g.values[b]! || g.hiddenAround(a).length - g.hiddenAround(b).length);
const chords = (g: Game) => g.topo.cells.filter((c) => g.canChord(c)).sort((a, b) => g.hiddenAround(b).length - g.hiddenAround(a).length);

/** The number the player is being asked to open around. */
let ready = -1;

const lessons: Lesson[] = [
  {
    title: 'Look around',
    text: (p) => p === 'touch' ? 'Drag to turn the block. Pinch to zoom.'
      : p === 'trackpad' ? 'Swipe with two fingers to turn the block, or click and drag. Pinch to zoom.'
      : 'Drag to turn the block. Scroll to zoom.',
    done: (_g, _f, orbited) => orbited,
  },
  {
    title: 'Open a cube',
    text: (p) => `${click(p)} the glowing cube. The first one is always safe.`,
    goal: () => ({ cells: [TUTORIAL_START], because: [], tone: 'safe' }),
    done: (g) => g.placed,
  },
  {
    title: 'Read a number',
    strict: true,
    text: (p) => `A number counts the mines touching it, corners included. ${click(p)} the highlighted one to light up the cubes it touches.`,
    goal: (g) => ({ cells: [], because: settled(g).slice(0, 1), tone: 'plain' }),
    done: (g, asked) => (asked >= 0 && asked === settled(g)[0]) || g.topo.cells.some((c) => g.state[c] === FLAGGED),
  },
  {
    title: 'Flag the mine',
    text: (p) => `As many closed cubes are left as the number says, so this one has to be a mine. ${
      p === 'touch' ? 'Press and hold it' : p === 'trackpad' ? 'Click it with two fingers, or point at it and press F,' : 'Right-click it, or point at it and press F,'} to flag it.`,
    goal: (g) => { const n = settled(g)[0]; return n === undefined ? null : { cells: g.hiddenAround(n), because: [n], tone: 'danger' }; },
    done: (g) => g.topo.cells.some((c) => g.state[c] === FLAGGED),
  },
  {
    title: 'Open the rest',
    text: (p) => `The highlighted number has its flag, so everything else around it is safe. ${click(p)} the number to open it all.`,
    goal: (g) => { const n = chords(g)[0]; ready = n ?? -1; return n === undefined ? null : { cells: g.hiddenAround(n), because: [n], tone: 'safe' }; },
    done: (g) => ready < 0 || !g.canChord(ready),
  },
  {
    title: 'Finish the block',
    text: (p) => `Open every cube that is not a mine. Spread pulls the cubes apart to show the middle, and Hint${p === 'touch' ? '' : ' (H)'} explains the next move.`,
    done: () => false,
  },
];

export const TUTORIAL: { spec: BoardSpec; lessons: Lesson[] } = {
  spec: { shape: 'block', dims: [4, 4, 4], mines: 5, mode: 'classic', seed: 604, noGuess: true },
  lessons,
};
export const tutorialGoal = (l: Lesson, g: Game) => l.goal?.(g) ?? null;
