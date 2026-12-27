import { expect, test, type Page } from '@playwright/test';
import { app, visit } from './helpers';

/** Everything on screen whose text runs out of its box, or out of the window. */
const spills = (page: Page) => page.evaluate(() => {
  const out: string[] = [];
  for (const el of document.querySelectorAll<HTMLElement>('#ui button, #ui h1, #ui h2, #ui h3, #ui p, #ui dt, #ui dd, #ui th, #ui td, #ui span, #ui small, #ui label')) {
    const r = el.getBoundingClientRect();
    if (!r.width || el.closest('.unseen, svg, .led') || getComputedStyle(el).visibility === 'hidden') continue;
    const name = `${el.tagName}.${el.className} "${el.textContent!.slice(0, 40)}"`;
    if (el.matches('button') && !el.closest('.console') && (el.scrollWidth > el.clientWidth + 2 || el.scrollHeight > el.clientHeight + 2)) out.push(`inside ${name} ${el.scrollWidth - el.clientWidth},${el.scrollHeight - el.clientHeight}`);
    if (!el.closest('.wide') && (r.left < -1 || r.right > innerWidth + 1)) out.push(`outside ${name}`);
    const key = el.closest('button');
    if (key && key !== el) { const k = key.getBoundingClientRect(); if (r.right > k.right + 1 || r.bottom > k.bottom + 1 || r.left < k.left - 1) out.push(`key ${name}`); }
  }
  const body = document.querySelector('.body');
  if (body && body.scrollWidth > body.clientWidth + 1) out.push('panel scrolls sideways');
  return out;
});
const SIZES = { phone: [390, 844], small: [360, 640], side: [844, 390], desk: [1280, 800] } as const;
const first: Record<string, string> = { en: 'New game', fr: 'Nouvelle partie', es: 'Nueva partida', de: 'Neues Spiel', pt: 'Novo jogo' };

for (const lang of Object.keys(first)) test(`${lang} fits everywhere`, async ({ browser }) => {
  await Promise.all(Object.entries(SIZES).map(async ([size, [width, height]]) => {
    const touch = size !== 'desk', c = await browser.newContext({ viewport: { width, height }, hasTouch: touch, isMobile: touch }), page = await c.newPage();
    const bad: string[] = [], look = async (where: string) => { for (const s of await spills(page)) bad.push(`${size} ${where}: ${s}`); };
    const errors = await visit(page, { settings: { lang, motion: 'reduced', volume: 0 } });
    await expect(page.getByRole('button', { name: first[lang] })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.lang)).toBe(lang);
    await page.waitForTimeout(400);
    await look('new player');
    await page.evaluate((stars) => {
      const { app } = window.determine;
      app.own.value = { ...app.own.value, stars, seconds: 99999, cubes: 123456, entries: { 'medium hourglass sweep': { played: 888, won: 777, best: 3725, streak: 5, bestStreak: 55, speed: 1.2, thrift: 1.04 } }, dailies: { [app.today.value]: { time: 754, clean: true } } };
      app.saved.value = null;
      app.set('highlight', true); app.set('competitive', true);
    }, Object.fromEntries(Array.from({ length: 11 }, (_, k) => [k + 1, 2])));
    await look('title');
    for (const p of ['new', 'missions', 'stats', 'settings', 'help', 'daily', 'race', 'privacy']) {
      await page.evaluate((p) => { window.determine.app.panel.value = p; }, p);
      await page.waitForTimeout(120);
      await look(p);
    }
    await page.evaluate(() => { window.determine.app.panel.value = null; window.determine.app.set('competitive', false); window.determine.app.set('highlight', false); const { session } = window.determine; session.free('medium', 'hourglass', 'sweep'); session.primary(session.game.topo.cells[3]); });
    await expect.poll(() => app(page, 'status')).toBe('playing');
    await page.evaluate(() => { window.determine.app.gap.value = -128; });
    await look('playing');
    await page.evaluate(() => window.determine.session.askHint());
    await page.waitForTimeout(200); await look('hint');
    await page.evaluate(() => { window.determine.app.panel.value = 'pause'; });
    await page.waitForTimeout(100); await look('pause');
    await page.evaluate(() => { const { session, app } = window.determine; app.panel.value = null; const g = session.game; session.secondary(g.topo.cells.find((c: number) => !g.mines[c] && !g.state[c])); });
    await expect(page.locator('.outcome')).toBeVisible();
    await look('lost');
    await page.evaluate(() => window.determine.session.couldI());
    await page.waitForTimeout(100); await look('why');
    await page.evaluate(() => { const { session } = window.determine; session.mission(1); session.primary(session.game.topo.cells[0]); });
    await expect.poll(() => app(page, 'status')).toBe('playing');
    await page.evaluate(() => { const s = window.determine.session, g = s.game; for (const c of g.topo.cells) if (!g.over && !g.mines[c] && !g.state[c]) s.primary(c); });
    await expect(page.locator('.sums')).toBeVisible({ timeout: 9000 });
    await look('won');
    // The result must leave the block some room.
    if (size === 'phone') expect(await page.evaluate(() => document.querySelector('.outcome')!.getBoundingClientRect().height)).toBeLessThan(430);
    expect(bad).toEqual([]);
    expect(errors).toEqual([]);
    await c.close();
  }));
});
test('the language follows the browser, and changes on the spot', async ({ browser }) => {
  const c = await browser.newContext({ locale: 'fr-CA' }), page = await c.newPage();
  await visit(page);
  await page.getByRole('button', { name: 'Réglages' }).click();
  await page.getByRole('radio', { name: 'Deutsch' }).click();
  await expect(page.getByRole('heading', { name: 'Optionen' })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('button', { name: 'Neues Spiel' })).toBeVisible();
});
