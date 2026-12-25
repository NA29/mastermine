import { FLAGGED, HIDDEN, OPEN, type Game } from './game';
import { Solver, type Deduction } from './solver';

export interface Hint {
  kind: 'safe' | 'mine' | 'wrong-flag' | 'none';
  cells: number[];
  because: number[];
  text: string;
}

const plural = (n: number, one: string, many = one + 's') => `${n} ${n === 1 ? one : many}`;

/** The next thing logic can prove, in words. Skips what the player has already done. */
export function hint(game: Game): Hint {
  const known = new Int8Array(game.topo.size).fill(-1);
  let mines = 0;
  for (const i of game.topo.cells) {
    if (game.state[i] === OPEN) known[i] = game.values[i]!;
    if (game.mines[i]) mines++;
  }
  const sweep = game.spec.mode === 'sweep';
  const solver = new Solver({ topo: game.topo, known, minesLeft: mines });
  for (let d = solver.step(); d; d = solver.step()) {
    const wrong = d.safe.filter((i) => game.state[i] === FLAGGED);
    if (wrong.length)
      return { kind: 'wrong-flag', cells: wrong, because: d.because, text: `${wrong.length > 1 ? 'These flags are' : 'This flag is'} on a safe cube. ${why(d, game)}` };
    const safe = d.safe.filter((i) => game.state[i] === HIDDEN);
    if (safe.length)
      return { kind: 'safe', cells: safe, because: d.because, text: `${why(d, game)} ${safe.length > 1 ? `These ${safe.length} cubes are` : 'This cube is'} safe to open.` };
    const mine = d.mines.filter((i) => game.state[i] === HIDDEN);
    if (mine.length)
      return { kind: 'mine', cells: mine, because: d.because, text: `${why(d, game)} ${mine.length > 1 ? `These ${mine.length} cubes are mines` : 'This cube is a mine'}. ${sweep ? 'Defuse' : 'Flag'} ${mine.length > 1 ? 'them' : 'it'}.` };
  }
  return { kind: 'none', cells: [], because: [], text: 'Nothing can be proven from here. This one is a guess.' };
}

function why(d: Deduction, game: Game): string {
  const v = (i: number) => game.values[i]!;
  switch (d.rule) {
    case 'number': {
      const n = v(d.because[0]!);
      if (!n) return 'An empty space touches no mines.';
      return d.mines.length
        ? n === 1 ? 'Only one closed cube touches this 1.' : `Only ${n} closed cubes touch this ${n}.`
        : `The ${n} already has ${n === 1 ? 'its mine' : `all ${n} of its mines`}.`;
    }
    case 'compare': {
      const a = v(d.because[0]!), b = v(d.because[1]!), k = d.extra ?? 0;
      const [first, second] = a === b ? [`One ${a}`, `the other ${b}`] : [`The ${a}`, `the ${b}`];
      return k
        ? `${first} needs ${k} more ${k === 1 ? 'mine' : 'mines'} than ${second}, and only ${plural(k, 'cube')} ${k === 1 ? 'touches' : 'touch'} ${a === b ? 'the first and not the second' : `the ${a} but not the ${b}`}.`
        : `Every closed cube around ${a === b ? `one ${a}` : `the ${a}`} also touches ${second}, so the same ${a === 1 || b === 1 ? 'mine counts' : 'mines count'} for both.`;
    }
    case 'cases':
      return `Every way to satisfy ${d.because.length > 1 ? `these ${d.because.length} numbers` : 'this number'} agrees.`;
    case 'count':
      return 'Go by the number of mines left.';
  }
}
