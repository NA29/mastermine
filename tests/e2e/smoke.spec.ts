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
