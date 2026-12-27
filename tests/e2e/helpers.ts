import { expect, type Page } from '@playwright/test';

/* The page exposes its state at ?test so tests know where cubes are. Every action still goes through real input. */
declare global { interface Window { mastermine: any } }

/** Most tests are about the game with everything in it, so they get easy mode unless they ask for the default. */
export async function visit(page: Page, asked: Record<string, unknown> = {}) {
  const seed = { ...asked, settings: { easy: true, ...(asked.settings as object) } };
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.addInitScript((s) => { if (sessionStorage.seeded) return; sessionStorage.seeded = '1'; for (const [k, v] of Object.entries(s)) localStorage.setItem('mastermine.' + k, JSON.stringify(v)); }, seed);
  await page.goto('/?test');
  await page.waitForFunction(() => window.mastermine && document.body.classList.contains('ready'));
  return errors;
}
export const game = <T>(page: Page, f: (g: any, s: any) => T) => page.evaluate(`(${f})(window.mastermine.session.game, window.mastermine.stage)`) as Promise<T>;
export const app = <T = any>(page: Page, k: string) => page.evaluate((k) => window.mastermine.app[k].value, k) as Promise<T>;
export const settle = async (page: Page) => { await page.waitForFunction(() => window.mastermine.stage.idle, null, { timeout: 7000 }); };

export async function dive(page: Page, level: 'Easy' | 'Medium' | 'Hard' = 'Easy', mode: 'Classic' | 'Defuse' = 'Classic', shape = 'Block') {
  await page.getByRole('button', { name: /New game/ }).click();
  await page.getByRole('radio', { name: mode, exact: true }).click();
  await page.getByRole('radio', { name: new RegExp(`^${level}(?! mode)`) }).click();
  await page.getByRole('radio', { name: shape, exact: true }).click();
  await page.getByRole('button', { name: 'Play', exact: true }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await settle(page);
}

/** Browsers driven by a program are not counted. Tests about counting have to look like a person's. */
export const pose = (page: Page) => page.addInitScript(() => Object.defineProperty(Navigator.prototype, 'webdriver', { get: () => false, configurable: true }));

/** A point on screen that really hits this cell, or null when something is in front of it. */
export const aim = (page: Page, cell: number) => page.evaluate((c) => {
  const { stage } = window.mastermine, p = stage.project(c);
  for (const [dx, dy] of [[0, 0], [9, 0], [-9, 0], [0, 9], [0, -9], [16, 16], [-16, 16], [16, -16], [-16, -16], [0, 24], [0, -24], [24, 0], [-24, 0]]) {
    const x = Math.round(p.x + dx!), y = Math.round(p.y + dy!);
    // Nobody aims at the last pixel of an edge: want a little room on every side.
    const hits = (X: number, Y: number) => stage.pick((X / innerWidth) * 2 - 1, 1 - (Y / innerHeight) * 2) === c;
    if (document.elementFromPoint(x, y)?.id === 'stage' && hits(x, y) && hits(x + 2, y) && hits(x - 2, y) && hits(x, y + 2) && hits(x, y - 2)) return { x, y };
  }
  return null;
}, cell);

/** Turn the block until the cell can be clicked, the way a player would. */
export async function find(page: Page, cell: number) {
  for (let k = 0; k < 26; k++) {
    const at = await aim(page, cell);
    if (at) return at;
    await page.mouse.move(700, 450);
    await page.mouse.wheel(k % 7 === 6 ? 0 : 170, k % 7 === 6 ? (k % 2 ? 330 : -330) : 0);
    await settle(page);
  }
  return null;
}
