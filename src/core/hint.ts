import { t, type Key } from '../words';
import { FLAGGED, HIDDEN, OPEN, type Game } from './game';
import { Solver, type Deduction } from './solver';

export interface Hint {
  kind: 'safe' | 'mine' | 'wrong-flag' | 'none';
  cells: number[];
  because: number[];
  text: string;
}

/** What follows from the numbers on show. Flags are the player's opinion, so they do not count. */
function solverFor(game: Game) {
  const known = new Int8Array(game.topo.size).fill(-1);
  let mines = 0;
  for (const i of game.topo.cells) {
    if (game.state[i] === OPEN) known[i] = game.values[i]!;
    if (game.mines[i]) mines++;
  }
  return new Solver({ topo: game.topo, known, minesLeft: mines });
}

/** The part of a deduction the player has not acted on yet. */
function news(d: Deduction, game: Game): Omit<Hint, 'text'> | null {
  const { because } = d;
  const wrong = d.safe.filter((i) => game.state[i] === FLAGGED);
  if (wrong.length) return { kind: 'wrong-flag', cells: wrong, because };
  const safe = d.safe.filter((i) => game.state[i] === HIDDEN);
  if (safe.length) return { kind: 'safe', cells: safe, because };
  const mine = d.mines.filter((i) => game.state[i] === HIDDEN);
  return mine.length ? { kind: 'mine', cells: mine, because } : null;
}

/** The next thing logic can prove, in words. Skips what the player has already done. */
export function hint(game: Game): Hint {
  const solver = solverFor(game);
  for (let d = solver.step(); d; d = solver.step()) {
    const h = news(d, game);
    if (!h) continue;
    const n = h.cells.length, reason = why(d, game);
    return { ...h, text: h.kind === 'wrong-flag' ? `${t('hWrong', { n })} ${reason}`
      : `${reason} ${t(h.kind === 'safe' ? 'hSafe' : game.spec.mode === 'sweep' ? 'hDefuse' : 'hFlag', { n })}` };
  }
  return { kind: 'none', cells: [], because: [], text: t('hNone') };
}

function why(d: Deduction, game: Game): string {
  const v = (i: number) => game.values[i]!;
  switch (d.rule) {
    case 'number': {
      const n = v(d.because[0]!);
      return n ? t(d.mines.length ? 'hOnly' : 'hHas', { n }) : t('hEmpty');
    }
    case 'compare': {
      const a = v(d.because[0]!), b = v(d.because[1]!), k = d.extra ?? 0;
      const key: Key = k ? (a === b ? 'hMoreSame' : 'hMore') : a === b ? 'hSameSame' : 'hSame';
      return t(key, { a, b, k, m: Math.min(a, b) });
    }
    case 'cases': return t('hCases', { n: d.because.length });
    case 'count': return t('hCount');
  }
}
