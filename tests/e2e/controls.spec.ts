import { expect, test } from '@playwright/test';
import { aim, app, dive, find, game, settle, visit } from './helpers';

const yaw = (page: any) => page.evaluate(() => [window.determine.stage.rig.yaw, window.determine.stage.rig.pitch, window.determine.stage.rig.zoomLevel]);
const opened = (page: any) => game(page, (g) => g.topo.cells.filter((c: number) => g.state[c] === 1).length);

test.beforeEach(async ({ page }) => { await visit(page); await dive(page); });

test('a drag turns the block, keeps gliding, and never opens a cube', async ({ page }) => {
  const [y0] = await yaw(page);
  await page.mouse.move(720, 450);
  await page.mouse.down();
  await page.mouse.move(900, 470, { steps: 8 });
  await page.mouse.up();
  const [y1] = await yaw(page);
  await page.waitForTimeout(350);
  const [y2] = await yaw(page);
  expect(y1).toBeLessThan(y0);
  expect(y2).toBeLessThan(y1);
  expect(await app(page, 'status')).toBe('ready');
});

test('a slow click opens; small jitter still counts as a click', async ({ page }) => {
  await page.mouse.move(720, 450);
  await page.mouse.down();
  await page.waitForTimeout(1300);
  await page.mouse.move(722, 452);
  await page.mouse.up();
  await expect.poll(() => app(page, 'status')).toBe('playing');
});

test('clicking to catch a spinning block only stops it', async ({ page }) => {
  await page.mouse.move(600, 450);
  await page.mouse.down();
  await page.mouse.move(1000, 450, { steps: 4 });
  await page.mouse.up();
  await page.mouse.click(720, 450);
  expect(await page.evaluate(() => window.determine.stage.rig.spinning)).toBe(false);
  await page.waitForTimeout(150);
  expect(await app(page, 'status')).toBe('ready');
});

test('trackpad: two-finger swipe orbits, pinch zooms', async ({ page }) => {
  const a = await yaw(page);
  const swipe = (o: object) => page.evaluate((o) => document.getElementById('stage')!.dispatchEvent(new WheelEvent('wheel', { bubbles: true, cancelable: true, clientX: 700, clientY: 450, ...o })), o);
  for (let k = 0; k < 10; k++) await swipe({ deltaX: -12, deltaY: 5 });
  await settle(page);
  const b = await yaw(page);
  expect(Math.abs(b[0] - a[0])).toBeGreaterThan(0.2);
  expect(b[1]).not.toBeCloseTo(a[1], 2);
  expect(b[2]).toBeCloseTo(a[2], 3);
  for (let k = 0; k < 10; k++) await swipe({ deltaY: -6, ctrlKey: true });
  await settle(page);
  expect((await yaw(page))[2]).toBeGreaterThan(b[2] * 1.3);
});

test('right click flags, blocks opening, and a second one clears it', async ({ page }) => {
  const c = await page.evaluate(() => window.determine.stage.pick(0, 0));
  await page.mouse.click(720, 450, { button: 'right' });
  expect(await game(page, (g) => g.state.indexOf(2))).toBe(c);
  await page.mouse.click(720, 450);
  await expect(page.getByText('Flagged. Remove the flag to open it.')).toBeVisible();
  expect(await app(page, 'status')).toBe('ready');
  await page.mouse.click(720, 450, { button: 'right' });
  expect(await game(page, (g) => g.state.indexOf(2))).toBe(-1);
});

test('hovered cubes answer to Space and F', async ({ page }) => {
  await page.mouse.move(720, 450);
  await page.keyboard.press('f');
  expect(await app(page, 'minesLeft')).toBe(9);
  await page.keyboard.press('f');
  await page.keyboard.press('Space');
  await expect.poll(() => app(page, 'status')).toBe('playing');
});

test('the whole game can be played from the keyboard', async ({ page }) => {
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowUp');
  await page.keyboard.press('Enter');
  await expect.poll(() => app(page, 'status')).toBe('playing');
  await settle(page);
  await page.keyboard.press('ArrowDown');
  expect(await page.evaluate(() => window.determine.stage.hovered)).toBeGreaterThanOrEqual(0);
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog', { name: 'Paused' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
});

test('with number help on: light up on click, isolate on Z, chord when satisfied, mark when forced', async ({ page }) => {
  await page.evaluate(() => { const { set } = window.determine.app; set('highlight', true); set('around', 'click'); });
  await page.mouse.click(720, 450);
  await expect.poll(() => app(page, 'status')).toBe('playing');
  await settle(page);
  const ids = await game(page, (g, s) => g.topo.cells.filter((c: number) => g.state[c] === 1 && g.values[c] > 0 && s.reachable(c)));
  let n = -1, at = null;
  for (const c of ids) if ((at = await aim(page, c))) { n = c; break; }
  const eye = () => page.evaluate(() => window.determine.stage.rig.distance as number);
  const before = await eye();
  for (let k = 0; k < 3; k++) await page.mouse.click(at!.x, at!.y);
  await settle(page);
  expect(await page.evaluate(() => window.determine.stage.focus)).toBe(-1);
  expect(await eye()).toBeCloseTo(before, 3);
  await page.keyboard.press('z');
  expect(await page.evaluate(() => window.determine.stage.focus)).toBe(n);
  await page.keyboard.press('Escape');
  expect(await page.evaluate(() => window.determine.stage.focus)).toBe(-1);
  await settle(page);
  const forced = await game(page, (g) => g.topo.cells.filter((c: number) => g.canMarkAll(c)));
  if (forced.length) {
    const p = await find(page, forced[0]);
    if (p) { await page.mouse.click(p.x, p.y, { button: 'right' }); expect(await app<number>(page, 'minesLeft')).toBeLessThan(10); }
  }
});

test('spread shows cubes that were hidden, and folds back', async ({ page }) => {
  const seen = () => page.evaluate(() => { const s = window.determine.stage; return s.cells.filter((c: number) => { const p = s.project(c); return s.pick((p.x / innerWidth) * 2 - 1, 1 - (p.y / innerHeight) * 2) === c; }).length; });
  const before = await seen();
  await page.getByRole('button', { name: 'Spread' }).click();
  await settle(page);
  expect(await seen()).toBeGreaterThan(before * 1.2);
  await page.keyboard.press('x');
  expect(await app(page, 'spread')).toBe(0);
  await settle(page);
  expect(await seen()).toBe(before);
});

test('opening is answered within a frame or two', async ({ page }) => {
  await page.mouse.click(720, 450);
  await expect.poll(() => app(page, 'status')).toBe('playing');
  await settle(page);
  const safe = await game(page, (g) => g.topo.cells.filter((c: number) => !g.mines[c] && g.state[c] === 0));
  let at = null;
  for (const c of safe) if ((at = await aim(page, c))) break;
  test.skip(!at, 'nothing safe in view on this seed');
  const n = await opened(page);
  await page.mouse.click(at!.x, at!.y);
  expect(await opened(page)).toBeGreaterThan(n);
});

test('the page itself never scrolls or shows a context menu', async ({ page }) => {
  const prevented = await page.evaluate(() => {
    const e = new MouseEvent('contextmenu', { bubbles: true, cancelable: true });
    document.getElementById('stage')!.dispatchEvent(e);
    const w = new WheelEvent('wheel', { bubbles: true, cancelable: true, deltaY: 100 });
    document.body.dispatchEvent(w);
    return [e.defaultPrevented, w.defaultPrevented, scrollY];
  });
  expect(prevented).toEqual([true, true, 0]);
});
