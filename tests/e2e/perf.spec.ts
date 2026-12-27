import { expect, test, type Page } from '@playwright/test';
import { app, dive, settle, visit } from './helpers';

const measure = (page: Page, ms: number, during: () => Promise<void>) => page.evaluate(() => { window.mastermine.stage.stats = { cpu: [], frame: [] }; })
  .then(during).then(() => page.waitForTimeout(ms)).then(() => page.evaluate(() => {
    const s = window.mastermine.stage.stats; window.mastermine.stage.stats = null;
    const at = (a: number[], q: number) => a.slice().sort((x, y) => x - y)[Math.floor(a.length * q)] ?? 0;
    return { frames: s.frame.length, fps: 1000 / (s.frame.reduce((a: number, b: number) => a + b, 0) / s.frame.length), frame95: at(s.frame, 0.95), cpu50: at(s.cpu, 0.5), cpu95: at(s.cpu, 0.95), cpuMax: at(s.cpu, 0.999), res: window.mastermine.stage.resolution };
  }));
const say = (n: string, r: object) => console.log(n, JSON.stringify(r, (_k, v) => (typeof v === 'number' ? +v.toFixed(2) : v)));

test('10x10x10 stays smooth while turning, cascading and exploding', async ({ page }) => {
  await visit(page, { settings: { motion: 'full' } });
  await dive(page, 'Hard');
  const spin = async () => {
    await page.mouse.move(500, 450); await page.mouse.down();
    for (let k = 0; k < 90; k++) await page.mouse.move(500 + 300 * Math.sin(k / 9), 450 + 90 * Math.cos(k / 7));
    await page.mouse.up();
  };
  const orbit = await measure(page, 300, spin);
  say('orbit', orbit);
  await settle(page);
  const cascade = await measure(page, 1500, async () => { await page.mouse.click(756, 430); await expect.poll(() => app(page, 'status')).toBe('playing'); });
  say('cascade', cascade);
  await settle(page);
  const boom = await measure(page, 3000, () => page.evaluate(() => { const s = window.mastermine.session; s.primary(s.game.topo.cells.find((c: number) => s.game.mines[c])); }));
  say('boom', boom);
  for (const r of [orbit, cascade, boom]) {
    expect(r.fps).toBeGreaterThan(57);
    expect(r.frame95).toBeLessThan(18.5);
    expect(r.res).toBe(1);
  }
  expect(orbit.cpu95).toBeLessThan(4);
  expect(cascade.cpu95).toBeLessThan(4);
  expect(boom.cpu95).toBeLessThan(8);
});

test('rests when nothing moves', async ({ page }) => {
  await visit(page);
  await dive(page, 'Medium');
  await page.mouse.move(5, 300);
  await settle(page);
  const idle = await measure(page, 1500, async () => {});
  say('idle', idle);
  expect(idle.frames / 1.5).toBeLessThan(36);
});

test('10x10x10 half played, every number kept, from outside and from within', async ({ page }) => {
  await visit(page, { settings: { motion: 'full', easy: false } });
  await page.evaluate(() => { const { session } = window.mastermine; session.free('hard', 'block', 'classic'); session.primary(555); });
  await expect.poll(() => app(page, 'status')).toBe('playing');
  await page.evaluate(() => { const { session: s, stage } = window.mastermine, g = s.game; for (const c of g.topo.cells) if (!g.over && g.progress < 0.5 && !g.state[c]) stage.play(g.mines[c] ? g.mark(c) : g.open(c), c); });
  await settle(page);
  const spin = async () => {
    await page.mouse.move(700, 450); await page.mouse.down();
    for (let k = 0; k < 90; k++) await page.mouse.move(700 + 300 * Math.sin(k / 9), 450 + 90 * Math.cos(k / 7));
    await page.mouse.up();
  };
  for (const [name, zoom] of [['outside', 1], ['at the wall', 0.3], ['within', 0.16]] as const) {
    await page.evaluate((z) => { const { rig } = window.mastermine.stage; rig.halt(); rig.home(z); }, zoom);
    await settle(page);
    const r = await measure(page, 300, spin);
    say(name, r);
    expect(r.fps).toBeGreaterThan(57);
    expect(r.frame95).toBeLessThan(18.5);
    expect(r.res).toBe(1);
    expect(r.cpu95).toBeLessThan(4);
  }
});
