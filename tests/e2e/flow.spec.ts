import { expect, test } from '@playwright/test';
import { aim, app, dive, find, game, settle, visit } from './helpers';

test('the lesson teaches, step by step, to the end', async ({ page }) => {
  await visit(page, { settings: { scroll: 'orbit', motion: 'full' } });
  await page.getByRole('button', { name: /Learn to play/ }).click();
  const title = (t: string) => expect(page.getByRole('heading', { name: t })).toBeVisible();
  await title('Look around');
  await page.mouse.move(720, 400); await page.mouse.down(); await page.mouse.move(1000, 430, { steps: 6 }); await page.mouse.up();
  await title('Open a cube');
  await settle(page);
  const click = async (c: number, button: 'left' | 'right' = 'left') => { await settle(page); const at = await find(page, c); expect(at).not.toBeNull(); await page.mouse.click(at!.x, at!.y, { button }); };
  await click(63);
  await title('Read a number');
  const n = await page.evaluate(() => [...window.mastermine.stage.hintBecause][0]);
  await click(n);
  await title('Flag the mine');
  // Get it wrong first: the lesson has to pick up where it was.
  const mine = await page.evaluate(() => [...window.mastermine.stage.hintCells][0]);
  await click(mine);
  await page.getByRole('button', { name: 'Take it back' }).click();
  await title('Flag the mine');
  expect(await page.evaluate(() => [...window.mastermine.stage.hintCells])).toEqual([mine]);
  await click(mine, 'right');
  await title('Open the rest');
  const rest = () => page.evaluate(() => [...window.mastermine.stage.hintCells] as number[]);
  for (let k = 0; k < 9 && (await page.getByRole('heading', { name: 'Open the rest' }).count()); k++) await click((await rest())[0]!);
  await title('Finish the block');
  expect(await app(page, 'status')).toBe('playing');
  await page.keyboard.press('h');
  await expect(page.getByRole('button', { name: 'Dismiss hint' })).toBeVisible();
  await page.keyboard.press('Escape');
  await title('Finish the block');
});

test('keyboard alone: menus, focus, and a board that speaks', async ({ page }) => {
  await visit(page);
  const open = page.getByRole('button', { name: /New game/ });
  await open.focus();
  await page.keyboard.press('Enter');
  await page.keyboard.press('Escape');
  await expect(open).toBeFocused();
  await page.keyboard.press('Enter');
  await page.getByRole('radio', { name: /^Easy (?!mode)/ }).focus();
  await page.keyboard.press('ArrowRight');
  await expect(page.getByRole('radio', { name: /^Medium/ })).toBeFocused();
  await expect(page.getByRole('radio', { name: /^Medium/ })).toHaveAttribute('aria-checked', 'true');
  await page.getByRole('button', { name: 'Play', exact: true }).focus();
  await page.keyboard.press('Enter');
  await settle(page);
  const says = (t: RegExp) => expect(page.locator('.unseen')).toHaveText(t);
  await page.keyboard.press('ArrowRight');
  await says(/^closed\. Column \d, row \d, layer \d\.$/);
  await page.keyboard.press('f');
  await says(/^flagged/);
  await page.keyboard.press('f');
  await page.keyboard.press('Space');
  await expect.poll(() => app(page, 'status')).toBe('playing');
});

test('an unfinished game survives a reload', async ({ page }) => {
  await visit(page);
  await dive(page, 'Medium', 'Classic', 'Sphere');
  await page.mouse.click(720, 450);
  await expect.poll(() => app(page, 'status')).toBe('playing');
  const s = await game(page, (g) => g.save().state);
  await page.reload();
  await page.getByRole('button', { name: /Continue/ }).click();
  expect(await game(page, (g) => g.save().state)).toBe(s);
  await expect(page.getByText('Medium sphere')).toBeVisible();
});

test('damaged storage is ignored', async ({ page }) => {
  const errors = await visit(page, { settings: { theme: 'nope', volume: 'loud' }, log: [1], run: { run: { kind: 'free', key: 'easy block classic' }, game: { spec: { shape: 'block', dims: [5, 5, 5], mines: 3, mode: 'classic', seed: 1, noGuess: true }, status: 'playing', mines: [9999], state: 'x' }, seconds: 3, hints: 0, rewinds: 0 }, last: { level: 7 } });
  await page.getByRole('button', { name: /Continue/ }).click();
  await expect(page.getByText('That game could not be restored.')).toBeVisible();
  await dive(page);
  expect(errors).toEqual([]);
});

test('daily starts open and is the same board twice', async ({ page }) => {
  await visit(page);
  // A game in progress must survive playing the daily.
  await dive(page, 'Medium');
  await page.mouse.click(720, 450);
  await expect.poll(() => app(page, 'status')).toBe('playing');
  const mine = await game(page, (g) => g.save().state);
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Quit to title' }).click();
  const board = async () => { await page.getByRole('button', { name: /Daily/ }).click(); await page.locator('.today .lead').click(); await expect.poll(() => app(page, 'status')).toBe('playing'); return game(page, (g) => g.save().mines.join()); };
  const a = await board();
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Quit to title' }).click();
  await expect(page.getByText(/In progress/)).toBeVisible();
  expect(await board()).toBe(a);
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Start over' }).click();
  await expect.poll(() => app(page, 'status')).toBe('playing');
  expect(await game(page, (g) => g.save().mines.join())).toBe(a);
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Quit to title' }).click();
  await page.getByRole('button', { name: /Continue/ }).click();
  expect(await game(page, (g) => g.save().state)).toBe(mine);
});

test('winning a mission earns flags and unlocks the next', async ({ page }) => {
  await visit(page);
  await page.getByRole('button', { name: /Missions/ }).click();
  await expect(page.getByRole('button', { name: '3. Locked', exact: true })).toBeDisabled();
  await page.getByRole('button', { name: /Four cubed/ }).click();
  await settle(page);
  await page.evaluate(() => window.mastermine.session.primary(0));
  await expect.poll(() => app(page, 'status')).toBe('playing');
  // Leave one cube for a real click.
  await page.evaluate(() => { const s = window.mastermine.session, g = s.game; for (const c of g.topo.cells) if (!g.mines[c] && !g.state[c] && g.safeRemaining > 1) s.primary(c); });
  await settle(page);
  const last = await game(page, (g) => g.topo.cells.find((c: number) => !g.mines[c] && !g.state[c]));
  if (last !== undefined) { const at = (await aim(page, last)) ?? (await find(page, last)); await page.mouse.click(at!.x, at!.y); }
  await expect(page.getByRole('img', { name: '3 of 3 flags' })).toBeVisible({ timeout: 6000 });
  await page.getByRole('button', { name: /Next: Slab/ }).click();
  await expect(page.getByText('2. Slab')).toBeVisible();
  expect(await page.evaluate(() => window.mastermine.app.missionUnlocked(3))).toBe(true);
});

test('works offline after one visit', async ({ page, context }) => {
  await visit(page);
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.waitForFunction(async () => (await caches.keys()).length > 0 && (await (await caches.open((await caches.keys())[0]!)).keys()).length > 5);
  await context.setOffline(true);
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Mastermine' })).toBeVisible();
  await dive(page);
  await page.mouse.click(720, 450);
  await expect.poll(() => app(page, 'status')).toBe('playing');
});
