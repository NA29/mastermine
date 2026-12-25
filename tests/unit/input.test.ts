import { describe, expect, it, vi } from 'vitest';
import { generate } from '../../src/core/generator';
import { Game } from '../../src/core/game';
import { hint } from '../../src/core/hint';

vi.stubGlobal('localStorage', { getItem: () => null, setItem() {}, removeItem() {} });
vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener() {} }));
vi.stubGlobal('navigator', { userAgent: 'Mac' });
const { looksLikeTrackpad: pad } = await import('../../src/app/input');

describe('telling a trackpad from a wheel', () => {
  const ev = (deltaY: number, wheelDeltaY: number, deltaX = 0) => ({ deltaMode: 0, deltaX, deltaY, wheelDeltaY });
  it('knows a trackpad at normal size', () => expect(pad(ev(4, -12))).toBe(true));
  it('knows a wheel', () => { expect(pad(ev(100, -120))).toBe(false); expect(pad({ deltaMode: 1, deltaX: 0, deltaY: 3 })).toBe(false); });
  it('knows a wheel with fractional steps', () => expect(pad(ev(133.33, -120))).toBe(false));
  it.each([0.5, 0.8, 0.9, 1.1, 1.25, 1.5, 2])('knows a trackpad with the page at %d', (z) => {
    for (const px of [2, 5, 9, 14]) expect(pad(ev(px / z, -3 * px), z), `${px}px`).toBe(true);
  });
  it.each([0.5, 0.8, 1.25, 1.5, 2])('knows a wheel with the page at %d', (z) => expect(pad(ev(100 / z, -120), z)).toBe(false));
  it('takes any sideways movement as a trackpad', () => expect(pad(ev(2.5, -9, 1))).toBe(true));
});

describe('hints next to empty space', () => {
  it('sees that everything around a zero is safe, even with a flag in the way', () => {
    for (let seed = 1; seed < 40; seed++) {
      const g = new Game({ shape: 'block', dims: [5, 5, 5], mines: 8, mode: 'classic', seed, noGuess: true });
      // Flags put down before the first cube stop the opening from spreading through them.
      const flags = [1, 6, 30];
      for (const f of flags) g.mark(f);
      const l = generate(g.topo, g.spec, 0);
      g.place(l.mines, l.proven);
      g.open(0);
      for (const f of flags) if (g.state[f] === 2) g.mark(f);
      const h = hint(g);
      expect(h.kind).not.toBe('none');
      for (const c of h.cells) expect(g.mines[c]).toBe(h.kind === 'mine' ? 1 : 0);
    }
  });
});
