import { FLAGGED, HIDDEN, type BoardSpec, type Game } from '../core/game';
import { t } from '../words';
import type { Tone } from '../render/stage';

export type Pointer = 'mouse' | 'trackpad' | 'touch';

export interface Goal { cells: number[]; because: number[]; tone: Tone }
export interface Lesson {
  id: 1 | 2 | 3 | 4 | 5 | 6;
  /** Only the number being pointed at will do. */
  strict?: boolean;
  goal?: (g: Game) => Goal | null;
  done: (g: Game, asked: number, orbited: boolean) => boolean;
}

export const TUTORIAL_START = 63;

const settled = (g: Game) => g.topo.cells.filter((c) => g.canMarkAll(c)).sort((a, b) => g.values[a]! - g.values[b]! || g.hiddenAround(a).length - g.hiddenAround(b).length);
const ready = (g: Game) => g.topo.cells.filter((c) => g.canChord(c)).sort((a, b) => g.hiddenAround(a).length - g.hiddenAround(b).length);

/** The cubes the player is being asked to open. */
let rest: number[] = [], around = -1;

const lessons: Lesson[] = [
  { id: 1, done: (_g, _f, orbited) => orbited },
  { id: 2, goal: () => ({ cells: [TUTORIAL_START], because: [], tone: 'safe' }), done: (g) => g.placed },
  {
    id: 3, strict: true,
    goal: (g) => ({ cells: [], because: settled(g).slice(0, 1), tone: 'plain' }),
    done: (g, asked) => (asked >= 0 && asked === settled(g)[0]) || g.topo.cells.some((c) => g.state[c] === FLAGGED),
  },
  {
    id: 4,
    goal: (g) => { const n = settled(g)[0]; return n === undefined ? null : { cells: g.hiddenAround(n), because: [n], tone: 'danger' }; },
    done: (g) => g.topo.cells.some((c) => g.state[c] === FLAGGED),
  },
  {
    id: 5,
    // Stays with the number it started with until everything around that one is open.
    goal: (g) => {
      if (!rest.some((c) => g.state[c] === HIDDEN)) rest = [];
      const n = rest.length ? around : ready(g)[0];
      if (n === undefined) return null;
      around = n;
      rest = g.hiddenAround(n);
      return { cells: rest, because: [n], tone: 'safe' };
    },
    done: (g) => !rest.some((c) => g.state[c] === HIDDEN),
  },
  { id: 6, done: () => false },
];

/** What a lesson says depends on how the player points at things. */
export function lessonText(id: Lesson['id'], p: Pointer): string {
  if (id === 1 || id === 4) return t(p === 'touch' ? `l${id}touch` : p === 'trackpad' ? `l${id}pad` : `l${id}mouse`);
  return t(p === 'touch' ? `l${id}touch` : `l${id}click`);
}

export const TUTORIAL: { spec: BoardSpec; lessons: Lesson[] } = {
  spec: { shape: 'block', dims: [4, 4, 4], mines: 5, mode: 'classic', seed: 604, noGuess: true },
  lessons,
};
export const tutorialGoal = (l: Lesson, g: Game) => l.goal?.(g) ?? null;
