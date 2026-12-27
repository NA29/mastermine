import { expect, test } from '@playwright/test';
import { app, dive, settle, visit } from './helpers';

test('starts, opens a cube, shows every sheet, without errors', async ({ page }) => {
  const errors = await visit(page, { taught: { yes: true } });
  await expect(page.getByRole('heading', { name: 'Mastermine' })).toBeVisible();
  for (const [button, sheet] of [['Stats', 'Stats'], ['Settings', 'Settings'], ['How to play', 'How to play'], ['Missions', 'Missions'], ['Race', 'Race'], ['Daily', 'Daily']] as const) {
    await page.getByRole('button', { name: button }).first().click();
    await expect(page.getByRole('dialog', { name: sheet })).toBeVisible();
    await page.getByRole('button', { name: 'Close' }).click();
    await expect(page.getByRole('dialog')).toHaveCount(0);
  }
  await dive(page, 'Easy');
  const v = page.viewportSize()!;
  await page.mouse.click(v.width / 2 - 10, v.height * 0.46);
  await expect.poll(() => app(page, 'status')).toBe('playing');
  await settle(page);
  expect(errors).toEqual([]);
});

// Safari gives a picture without a width the whole row, and the words end up on top of it.
test('pictures of blocks stay beside their words', async ({ page }) => {
  await visit(page, { taught: { yes: true } });
  const apart = async (sheet: string) => {
    const [thumb, words] = [page.locator(`${sheet} > .thumb`), page.locator(`${sheet} > div`).first()];
    await expect(thumb).toBeVisible();
    const [a, b] = [(await thumb.boundingBox())!, (await words.boundingBox())!];
    expect(a.width).toBeGreaterThan(50);
    expect(a.x + a.width).toBeLessThanOrEqual(b.x);
  };
  await page.getByRole('button', { name: 'Daily' }).first().click();
  await apart('.today');
  await page.evaluate(() => {
    const { app } = window.mastermine;
    app.challenge.value = { name: 'Ada', seconds: 61, spec: { shape: 'block', dims: [7, 7, 7], mines: 40, mode: 'classic', seed: 1, noGuess: true } };
    app.panel.value = 'challenge';
  });
  await apart('.duel');
});
