import { expect, test } from '@playwright/test';
import { aim, app, dive, find, game, settle, visit } from './helpers';

const orbitWheel = { settings: { scroll: 'orbit', motion: 'full' } };

/** Plays by asking for hints and acting on them with the mouse, never touching the rules directly. */
async function playToTheEnd(page: import('@playwright/test').Page) {
  const box = page.viewportSize()!;
  await page.mouse.click(box.width / 2, box.height / 2);
  await expect.poll(() => app(page, 'status')).toBe('playing');
  await settle(page);
  let peeled = 0;
  for (let turn = 0; turn < 160 && (await app(page, 'status')) === 'playing'; turn++) {
    await page.keyboard.press('h');
    // Wait for the view to stop turning, as anyone would before clicking.
    await page.waitForFunction(() => { const r = window.determine.stage.rig; return Math.abs(r.goalYaw - r.yaw) + Math.abs(r.goalPitch - r.pitch) < 0.004; });
    const h = await app(page, 'hint');
    expect(h.kind).not.toBe('none');
    let at = null, cell = -1;
    for (const c of h.cells) if ((at = await aim(page, c))) { cell = c; break; }
    if (!at) { cell = h.cells[0]; at = await find(page, cell); }
    if (!at) {
      // Buried: peel layers until it shows.
      for (let k = 0; k < 8 && !at; k++) { await page.keyboard.press('e'); await settle(page); at = await aim(page, cell); peeled++; }
    }
    expect(at, `cube ${cell} can be reached`).not.toBeNull();
    const button = h.kind === 'mine' ? 'right' : 'left';
    await page.mouse.click(at!.x, at!.y, { button });
    if ((await app(page, 'status')) === 'won') break;
    await settle(page);
    // Like a person, finish what the hint showed before asking again.
    for (const c of h.cells) {
      if (c === cell || (await app(page, 'status')) !== 'playing' || (await game(page, `(g) => g.state[${c}]` as never)) !== 0) continue;
      const p = await aim(page, c);
      if (p) await page.mouse.click(p.x, p.y, { button });
    }
    if ((await app(page, 'status')) === 'won') break; // the camera now drifts for good
    await settle(page);
    while ((await app<number>(page, 'peel')) > 0) await page.keyboard.press('q');
    await settle(page);
  }
  return peeled;
}

test('a whole classic game can be won with the mouse', async ({ page }) => {
  test.setTimeout(90_000);
  const errors = await visit(page, orbitWheel);
  await dive(page, 'Easy');
  await playToTheEnd(page);
  expect(await app(page, 'status')).toBe('won');
  await expect(page.getByRole('heading', { name: 'All clear' })).toBeVisible();
  await expect(page.getByText('With help, so no record')).toBeVisible();
  await page.getByRole('button', { name: 'New board' }).last().click();
  await expect.poll(() => app(page, 'status')).toBe('ready');
  expect(errors).toEqual([]);
});

test('a whole sweep game can be won with the mouse', async ({ page }) => {
  test.setTimeout(90_000);
  const errors = await visit(page, orbitWheel);
  await dive(page, 'Easy', 'Defuse', 'Sphere');
  await playToTheEnd(page);
  expect(await app(page, 'status')).toBe('won');
  expect(errors).toEqual([]);
});

test('losing explodes, take it back restores, and the clock carries on', async ({ page }) => {
  await visit(page, orbitWheel);
  await dive(page, 'Easy');
  await page.mouse.click(720, 450);
  await expect.poll(() => app(page, 'status')).toBe('playing');
  await settle(page);
  const before = await game(page, (g) => JSON.stringify(g.save()));
  const mines = await game(page, (g) => g.topo.cells.filter((c: number) => g.mines[c]));
  let hit = null;
  for (const m of mines) if ((hit = await aim(page, m))) break;
  hit ??= await find(page, mines[0]);
  await page.mouse.click(hit!.x, hit!.y);
  expect(await app(page, 'status')).toBe('lost');
  await expect(page.getByRole('heading', { name: 'You hit a mine' })).toBeVisible({ timeout: 6000 });
  await page.getByRole('button', { name: 'Take it back' }).click();
  expect(await game(page, (g) => JSON.stringify(g.save()))).toBe(before);
  await expect(page.getByRole('button', { name: 'Hint' })).toBeVisible();
  const t = await app<number>(page, 'seconds');
  await expect.poll(() => app<number>(page, 'seconds')).toBeGreaterThan(t);
});
