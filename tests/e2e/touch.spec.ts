import { expect, test, type CDPSession, type Page } from '@playwright/test';
import { app, dive, game, settle, visit } from './helpers';

type P = [number, number];
const send = (c: CDPSession, type: string, pts: P[]) => c.send('Input.dispatchTouchEvent', { type: type as 'touchStart', touchPoints: pts.map(([x, y], id) => ({ x, y, id })) });
const centre = (page: Page): P => { const v = page.viewportSize()!; return [v.width / 2 - 22, v.height * 0.46]; };

test('tap opens, hold flags, drag turns, pinch zooms, tool switches', async ({ page, context }) => {
  const errors = await visit(page);
  await dive(page, 'Easy');
  const cdp = await context.newCDPSession(page), [x, y] = centre(page);
  const rig = () => page.evaluate(() => [window.mastermine.stage.rig.yaw, window.mastermine.stage.rig.zoomLevel] as const);

  await send(cdp, 'touchStart', [[x, y]]); await page.waitForTimeout(550); await send(cdp, 'touchEnd', []);
  expect(await app(page, 'minesLeft')).toBe(9);
  await send(cdp, 'touchStart', [[x, y]]); await page.waitForTimeout(550); await send(cdp, 'touchEnd', []);
  expect(await app(page, 'minesLeft')).toBe(10);

  const [y0, z0] = await rig();
  await send(cdp, 'touchStart', [[x, y]]);
  for (let k = 1; k <= 8; k++) await send(cdp, 'touchMove', [[x + k * 14, y]]);
  await send(cdp, 'touchEnd', []);
  await settle(page);
  expect((await rig())[0]).toBeLessThan(y0 - 0.3);
  expect(await app(page, 'status')).toBe('ready');

  await send(cdp, 'touchStart', [[x - 40, y], [x + 40, y]]);
  for (let k = 1; k <= 8; k++) await send(cdp, 'touchMove', [[x - 40 - k * 8, y], [x + 40 + k * 8, y]]);
  await send(cdp, 'touchEnd', []);
  await settle(page);
  expect((await rig())[1]).toBeGreaterThan(z0 * 1.4);
  expect(await app(page, 'status')).toBe('ready');

  await page.getByRole('radio', { name: 'Flag' }).tap();
  await page.touchscreen.tap(x, y);
  expect(await app(page, 'minesLeft')).toBe(9);
  await page.touchscreen.tap(x, y);
  expect(await app(page, 'minesLeft')).toBe(10);
  await page.getByRole('radio', { name: 'Open' }).tap();
  await page.touchscreen.tap(x, y);
  await expect.poll(() => app(page, 'status')).toBe('playing');
  expect(errors).toEqual([]);
});

for (const [w, h] of [[360, 640], [393, 852], [852, 393], [768, 1024]] as const)
  test(`nothing overflows or overlaps at ${w}x${h}`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: h });
    await visit(page);
    const wide = () => page.evaluate(() => [...document.querySelectorAll('#ui button, #ui h1, #ui h2, #ui p')].filter((e) => { const r = e.getBoundingClientRect(); return r.width && (r.left < -1 || r.right > innerWidth + 1); }).map((e) => e.textContent));
    expect(await wide()).toEqual([]);
    for (const b of ['New game', 'Daily', 'Missions', 'Settings']) await expect(page.getByRole('button', { name: new RegExp(b) })).toBeInViewport({ ratio: 0.9 });
    await dive(page, 'Easy');
    expect(await wide()).toEqual([]);
    const boxes = await page.evaluate(() => ['.dock', '.console', '.left'].map((s) => { const r = document.querySelector(s)!.getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom] as const; }));
    for (let a = 0; a < 3; a++) for (let b = a + 1; b < 3; b++) {
      const [p, q] = [boxes[a]!, boxes[b]!];
      expect(p[0] < q[2] && q[0] < p[2] && p[1] < q[3] && q[1] < p[3], `${a} overlaps ${b}`).toBe(false);
    }
    // Every corner of the block is on screen and clear of the dock.
    const span = await game(page, (_g, s) => { const ps = [0, 4, 20, 24, 100, 104, 120, 124].map((c) => s.project(c)); return [Math.min(...ps.map((p) => p.x)), Math.max(...ps.map((p) => p.x)), Math.min(...ps.map((p) => p.y)), Math.max(...ps.map((p) => p.y))]; });
    expect(span[0]).toBeGreaterThan(0); expect(span[1]).toBeLessThan(w); expect(span[2]).toBeGreaterThan(40); expect(span[3]).toBeLessThan(boxes[0]![1] + 10);
  });

test('two fingers slide, a third does not disturb them, an interrupted drag stops dead', async ({ page, context }) => {
  await visit(page);
  await dive(page, 'Easy');
  const cdp = await context.newCDPSession(page);
  const state = () => page.evaluate(() => { const { rig } = window.mastermine.stage, p = window.mastermine.stage.project(62); return { x: p.x, y: p.y, zoom: rig.zoomLevel, yaw: rig.yaw }; });

  const a = await state();
  await send(cdp, 'touchStart', [[120, 280], [230, 280]]);
  // Real fingers never keep their distance exactly.
  for (let k = 1; k <= 10; k++) await send(cdp, 'touchMove', [[120 + (k % 2), 280 + k * 9], [230, 280 + k * 9]]);
  await send(cdp, 'touchEnd', []);
  await settle(page);
  const b = await state();
  expect(b.y - a.y).toBeGreaterThan(70);
  expect(b.y - a.y).toBeLessThan(110);

  await send(cdp, 'touchStart', [[65, 300], [165, 300]]);
  await send(cdp, 'touchStart', [[65, 300], [165, 300], [325, 420]]);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [{ x: 165, y: 300, id: 1 }, { x: 325, y: 420, id: 2 }] });
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: 166, y: 300, id: 1 }, { x: 325, y: 420, id: 2 }] });
  expect(Math.abs((await state()).zoom / b.zoom - 1)).toBeLessThan(0.03);
  await send(cdp, 'touchEnd', []);
  await settle(page);

  await send(cdp, 'touchStart', [[100, 300]]);
  for (let k = 1; k <= 6; k++) await send(cdp, 'touchMove', [[100 + k * 20, 300]]);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchCancel', touchPoints: [] });
  await page.waitForTimeout(150);
  const c = await state();
  await page.waitForTimeout(400);
  expect(Math.abs((await state()).yaw - c.yaw)).toBeLessThan(0.05);
});

test('scrolling a panel leaves its sliders alone', async ({ page, context }) => {
  await page.setViewportSize({ width: 360, height: 640 });
  await visit(page);
  await page.getByRole('button', { name: /New game/ }).tap();
  await page.getByRole('radio', { name: /^Custom/ }).tap();
  await page.waitForTimeout(500);
  const cdp = await context.newCDPSession(page), body = page.locator('.body');
  const values = () => page.locator('input[type=range]').evaluateAll((all) => all.map((e) => (e as HTMLInputElement).value));
  const was = await values(), box = (await page.getByRole('slider', { name: 'Mines' }).boundingBox())!;
  const x = box.x + 30, y = box.y + box.height / 2;
  await send(cdp, 'touchStart', [[x, y]]);
  for (let k = 1; k <= 12; k++) { await send(cdp, 'touchMove', [[x, y - k * 15]]); await page.waitForTimeout(16); }
  await send(cdp, 'touchEnd', []);
  expect(await body.evaluate((e) => e.scrollTop)).toBeGreaterThan(60);
  expect(await values()).toEqual(was);
});

test('the block keeps up with the finger, and a flick soon comes to rest', async ({ page, context }) => {
  await visit(page);
  await dive(page, 'Medium');
  const cdp = await context.newCDPSession(page), [x, y] = centre(page);
  const yaw = () => page.evaluate(() => window.mastermine.stage.rig.yaw as number);
  await page.evaluate(() => window.mastermine.stage.rig.face(0, 0.1)); await settle(page);
  const near = await page.evaluate(([x, y]) => window.mastermine.stage.pick((x! / innerWidth) * 2 - 1, 1 - (y! / innerHeight) * 2) as number, [x, y]);
  const at = () => page.evaluate((c) => window.mastermine.stage.project(c).x as number, near);
  const x0 = await at();
  await send(cdp, 'touchStart', [[x, y]]);
  // Turning starts once the finger has gone further than a tap may.
  for (let k = 1; k <= 12; k++) await send(cdp, 'touchMove', [[x + k * 5, y]]);
  await page.waitForTimeout(200);
  const moved = (await at()) - x0;
  expect(moved).toBeGreaterThan(30); expect(moved).toBeLessThan(75);
  // Held still before letting go: it stays put.
  const held = await yaw();
  await send(cdp, 'touchEnd', []);
  await page.waitForTimeout(300);
  expect(Math.abs((await yaw()) - held)).toBeLessThan(0.02);

  // The hardest flick there is.
  await page.evaluate(() => { const { rig } = window.mastermine.stage; rig.grab(); rig.release(40, 0); });
  await page.waitForTimeout(1300);
  const rest = await yaw();
  expect(Math.abs(rest - held)).toBeGreaterThan(0.8); expect(Math.abs(rest - held)).toBeLessThan(1.6);
  await page.waitForTimeout(300);
  expect(Math.abs((await yaw()) - rest)).toBeLessThan(0.02);
});

for (const [w, h] of [[320, 568], [375, 667], [393, 852], [852, 393], [1280, 800]] as const)
  test(`the menu keeps its words inside the buttons at ${w}x${h}`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: h });
    await visit(page);
    /** Words that stick out of their button, or were cut short to fit. */
    const spilt = () => page.evaluate(() => [...document.querySelectorAll('.field .key')].flatMap((b) => {
      const k = b.getBoundingClientRect(), r = document.createRange();
      r.selectNodeContents(b);
      const out = [...r.getClientRects()].some((c) => c.width > 0 && (c.left < k.left || c.right > k.right || c.top < k.top - 1 || c.bottom > k.bottom + 1));
      return out || [...b.querySelectorAll('small')].some((s) => s.scrollWidth > s.clientWidth) ? [b.textContent] : [];
    }));
    expect(await spilt()).toEqual([]);
    // A daily under way, with another game to go back to.
    await page.evaluate(async () => { const { session: s } = window.mastermine, wait = () => new Promise((r) => setTimeout(r, 1200)); s.daily(); await wait(); const g = s.game; s.primary(g.topo.cells.find((c: number) => !g.mines[c] && !g.state[c])); await wait(); s.free('custom', 'hourglass', 'sweep', { dims: [12, 12, 12], mines: 60 }); await wait(); s.primary(s.game.topo.cells[0]); await wait(); });
    await page.reload();
    await page.waitForFunction(() => window.mastermine && document.body.classList.contains('ready'));
    await expect(page.getByRole('button', { name: /Daily.*In progress/ })).toBeVisible();
    await expect(page.getByRole('button', { name: /Continue/ })).toBeVisible();
    expect(await spilt()).toEqual([]);
  });

test('the page behind the game takes the colour of the theme', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' });
  await visit(page);
  const back = () => page.evaluate(() => [getComputedStyle(document.documentElement).backgroundColor, getComputedStyle(document.body).backgroundColor]);
  expect(await back()).toEqual(['rgb(25, 27, 28)', 'rgb(25, 27, 28)']);
  await page.evaluate(() => window.mastermine.app.set('theme', 'classic'));
  await expect.poll(back).toEqual(['rgb(11, 130, 128)', 'rgb(11, 130, 128)']);
});
