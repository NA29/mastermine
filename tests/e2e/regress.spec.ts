import { expect, test } from '@playwright/test';
import { aim, app, dive, find, game, settle, visit } from './helpers';

/* One test for every bug a reviewer found, so none of them comes back. */

type P = import('@playwright/test').Page;
const openFirst = async (page: P) => { await page.mouse.click(720, 450); await expect.poll(() => app(page, 'status')).toBe('playing'); await settle(page); };
const state = (page: P) => game<string>(page, (g) => JSON.stringify(g.save()));
const aMine = async (page: P) => {
  const mines = await game<number[]>(page, (g) => g.topo.cells.filter((c: number) => g.mines[c]));
  for (const m of mines) { const at = await aim(page, m); if (at) return { m, at }; }
  return { m: mines[0]!, at: (await find(page, mines[0]!))! };
};

test('a double-click opens one cube, not the one behind it as well', async ({ page }) => {
  await visit(page); await dive(page); await openFirst(page);
  const safe = await game<number[]>(page, (g) => g.topo.cells.filter((c: number) => !g.mines[c] && !g.state[c] && g.values[c]));
  let at = null, cell = -1;
  for (const c of safe) if ((at = await aim(page, c))) { cell = c; break; }
  test.skip(!at, 'nothing safe in view on this seed');
  await page.mouse.dblclick(at!.x, at!.y, { delay: 20 });
  await page.waitForTimeout(100);
  expect(await app(page, 'status')).not.toBe('lost');
  expect(await game(page, `(g) => g.state[${cell}]` as never)).toBe(1);
  expect(await page.evaluate(() => window.determine.stage.focus)).toBe(-1);
});

test('after clicking a dock button, Space still acts on the pointed cube', async ({ page }) => {
  await visit(page); await dive(page);
  await page.getByRole('button', { name: 'Hint' }).click();
  await expect(page.getByText('Any cube is safe to start with.')).toBeVisible();
  await page.mouse.move(720, 450);
  await page.keyboard.press('f');
  expect(await app(page, 'minesLeft')).toBe(9);
  await page.keyboard.press('f');
  await page.keyboard.press('Space');
  await expect.poll(() => app(page, 'status')).toBe('playing');
  expect(await app(page, 'hintsUsed')).toBe(0);
});

test('N starts over but Undo brings the old board back', async ({ page }) => {
  await visit(page); await dive(page); await openFirst(page);
  const before = await state(page);
  await page.keyboard.press('n');
  await expect.poll(() => app(page, 'status')).toBe('ready');
  await page.getByRole('button', { name: 'Undo' }).click();
  expect(await state(page)).toBe(before);
  await expect(page.getByRole('button', { name: 'Undo' })).toHaveCount(0);
});

test('a press that began on the old board does nothing to the new one', async ({ page }) => {
  await visit(page); await dive(page); await openFirst(page);
  await page.mouse.move(720, 450);
  await page.mouse.down();
  await page.keyboard.press('n');
  await page.mouse.up();
  await page.waitForTimeout(400);
  expect(await app(page, 'status')).toBe('ready');
  await page.mouse.click(720, 450);
  await expect.poll(() => app(page, 'status')).toBe('playing');
});

test('a cube that was peeled away cannot be flagged from the keyboard', async ({ page }) => {
  await visit(page); await dive(page);
  await page.mouse.move(5, 895);
  await page.keyboard.press('ArrowRight');
  for (let k = 0; k < 4; k++) await page.keyboard.press('e');
  const cursor = await page.evaluate(() => window.determine.stage.hovered);
  await page.keyboard.press('f');
  const flagged = await game<number>(page, (g) => g.state.indexOf(2));
  if (flagged >= 0) expect(await page.evaluate((c) => window.determine.stage.reachable(c), flagged)).toBe(true);
  else expect(cursor).toBe(-1);
});

test('two quick defuses leave the right numbers on screen', async ({ page }) => {
  await visit(page); await dive(page, 'Easy', 'Defuse'); await openFirst(page);
  const wrong = await page.evaluate(async () => {
    const { session, stage } = window.determine, g = session.game;
    for (const m of g.topo.cells.filter((c: number) => g.mines[c]).slice(0, 5)) session.secondary(m);
    await new Promise((r) => setTimeout(r, 2500));
    return g.topo.cells.filter((c: number) => g.state[c] === 1 && stage.value[stage.slot[c]] !== g.values[c]).length;
  });
  expect(wrong).toBe(0);
});

test('a loss shows one mine, and only "Show the mines" gives the rest away', async ({ page }) => {
  await visit(page); await dive(page); await openFirst(page);
  const { at } = await aMine(page);
  await page.mouse.click(at.x, at.y);
  expect(await app(page, 'status')).toBe('lost');
  await expect(page.getByRole('heading', { name: 'You hit a mine' })).toBeVisible({ timeout: 7000 });
  const shownMines = () => page.evaluate(() => { const { stage } = window.determine; return stage.cells.filter((_: number, k: number) => stage.shown[k] === 3 || stage.shown[k] === 4).length; });
  const few = await shownMines();
  expect(few).toBeLessThanOrEqual(1);
  await page.getByRole('button', { name: 'Show the mines' }).click();
  await expect.poll(shownMines).toBeGreaterThan(few + 5);
  await expect(page.getByRole('button', { name: 'Take it back' })).toHaveCount(0);
});

test('a loss that is taken back and lost again after a reload counts once', async ({ page }) => {
  await visit(page); await dive(page); await openFirst(page);
  const lose = async () => { const { at } = await aMine(page); await page.mouse.click(at.x, at.y); expect(await app(page, 'status')).toBe('lost'); };
  const played = async () => Object.values((await app(page, 'log')).entries as Record<string, { played: number }>).reduce((n, e) => n + e.played, 0);
  await lose();
  await expect(page.getByRole('button', { name: 'Take it back' })).toBeVisible({ timeout: 7000 });
  expect(await played()).toBe(1);
  await page.getByRole('button', { name: 'Take it back' }).click();
  await page.reload();
  await page.getByRole('button', { name: /Continue/ }).click();
  await settle(page);
  await lose();
  expect(await played()).toBe(1);
});

test('two tabs add to the same stats instead of overwriting each other', async ({ page, context }) => {
  await visit(page);
  const other = await context.newPage();
  await other.goto('/?test');
  await other.waitForFunction(() => window.determine);
  const win = (p: P) => p.evaluate(async () => {
    const s = window.determine.session;
    s.free('easy', 'block', 'classic');
    s.primary(0);
    while (s.game.status === 'ready') await new Promise((r) => setTimeout(r, 30));
    for (const c of s.game.topo.cells) if (!s.game.mines[c] && !s.game.state[c]) s.primary(c);
    return s.game.status;
  });
  expect(await win(page)).toBe('won');
  expect(await win(other)).toBe('won');
  const total = await other.evaluate(() => Object.values(JSON.parse(localStorage['determine.log']).entries as Record<string, { won: number }>).reduce((n, e) => n + e.won, 0));
  expect(total).toBe(2);
});

test('damaged stats never blank the page', async ({ page }) => {
  const errors = await visit(page, { log: { entries: { a: null, b: { played: 'x' } }, stars: null, dailies: { '2026-01-01': null }, seconds: 'no' }, run: { run: null, game: {} }, 'run-daily': [3] });
  await page.getByRole('button', { name: /Stats/ }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: /Missions/ }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  expect(errors).toEqual([]);
});

test('losing the graphics pauses play, and getting them back carries on', async ({ page }) => {
  await visit(page); await dive(page); await openFirst(page);
  const before = await state(page);
  await page.evaluate(() => { const gl = document.querySelector<HTMLCanvasElement>('#stage')!.getContext('webgl2')!; (window as any).lose = gl.getExtension('WEBGL_lose_context'); (window as any).lose.loseContext(); });
  await expect(page.getByText('The graphics were interrupted')).toBeVisible();
  await page.mouse.click(720, 450);
  await page.keyboard.press('Space');
  expect(await state(page)).toBe(before);
  await page.evaluate(() => (window as any).lose.restoreContext());
  await expect(page.getByText('The graphics were interrupted')).toHaveCount(0);
  await page.waitForTimeout(500);
  const shot = await page.screenshot({ clip: { x: 520, y: 250, width: 400, height: 400 } });
  expect(shot.length).toBeGreaterThan(20_000); // an empty room compresses to almost nothing
  await expect.poll(() => app(page, 'blind')).toBe(false);
});

test('a swipe over the dock still turns the block', async ({ page }) => {
  await visit(page); await dive(page);
  const yaw = () => page.evaluate(() => window.determine.stage.rig.yaw as number);
  const a = await yaw();
  const b = (await page.getByRole('button', { name: 'Hint' }).boundingBox())!;
  await page.evaluate(([x, y]) => { for (let k = 0; k < 8; k++) document.elementFromPoint(x!, y!)!.dispatchEvent(new WheelEvent('wheel', { bubbles: true, cancelable: true, clientX: x, clientY: y, deltaX: -14, deltaY: 3 })); }, [b.x + 10, b.y + 10]);
  await settle(page);
  expect(Math.abs((await yaw()) - a)).toBeGreaterThan(0.15);
});

test('one cube can never fill the screen', async ({ page }) => {
  await visit(page); await dive(page);
  await page.mouse.move(720, 450);
  for (let k = 0; k < 60; k++) await page.keyboard.press('+');
  await settle(page);
  const d = await page.evaluate(() => { const s = window.determine.stage, a = s.project(62), b = s.project(63); return Math.hypot(a.x - b.x, a.y - b.y); });
  expect(d).toBeLessThan(420);
});

test('a hint that can already be seen does not move the view', async ({ page }) => {
  await visit(page); await dive(page); await openFirst(page);
  const pose = () => page.evaluate(() => { const r = window.determine.stage.rig; return [r.yaw, r.pitch] as [number, number]; });
  await page.keyboard.press('h');
  await settle(page);
  const a = await pose();
  await page.keyboard.press('Escape');
  await page.keyboard.press('h');
  await settle(page);
  const b = await pose();
  expect(Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1])).toBeLessThan(0.01);
  expect(b[1]).toBeGreaterThan(-0.7);
});

test('two numbers at full size never land on each other', async ({ page }) => {
  await visit(page); await dive(page, 'Hard'); await openFirst(page);
  await page.mouse.move(5, 895);
  for (let turn = 0; turn < 5; turn++) {
    await page.evaluate((k) => window.determine.stage.rig.face(0.6 + k * 0.9, 0.2 + (k % 3) * 0.35), turn);
    await settle(page);
    await page.waitForTimeout(350);
    const worst = await page.evaluate(() => {
      const s = window.determine.stage, all = [];
      for (let k = 0; k < s.soupCount; k++) { const j = s.soupSlot[k]; if (s.veil[j] < 0.5) all.push(s.project(s.cells[j])); }
      // One cube to the side, in pixels, to know how large a digit is here.
      const one = s.project(s.cells[0]), two = s.project(s.cells[1]), size = Math.hypot(one.x - two.x, one.y - two.y);
      let n = 0;
      for (const a of all) for (const b of all) if (a !== b && Math.hypot(a.x - b.x, a.y - b.y) < size * 0.2) n++;
      return { n, shown: all.length };
    });
    expect(worst.n).toBe(0);
    expect(worst.shown).toBeGreaterThan(3);
  }
});

test('what the lesson points at can be clicked from any side', async ({ page }) => {
  await visit(page);
  await page.getByRole('button', { name: /Learn to play/ }).click();
  await page.mouse.move(720, 400); await page.mouse.down(); await page.mouse.move(980, 430, { steps: 6 }); await page.mouse.up();
  await settle(page);
  const start = (await find(page, 63))!;
  await page.mouse.click(start.x, start.y);
  await expect(page.getByRole('heading', { name: 'Read a number' })).toBeVisible();
  for (let k = 0; k < 6; k++) {
    await page.evaluate((k) => window.determine.stage.rig.face(k * 1.05, k % 2 ? 0.7 : -0.3), k);
    await settle(page);
    const number = await page.evaluate(() => [...window.determine.stage.hintBecause][0] as number);
    expect(await aim(page, number), `side ${k}`).not.toBeNull();
  }
});

test('reduced motion: a loss throws nothing around', async ({ page }) => {
  await visit(page, { settings: { motion: 'reduced' } }); await dive(page); await openFirst(page);
  const { at } = await aMine(page);
  await page.mouse.click(at.x, at.y);
  expect(await app(page, 'status')).toBe('lost');
  expect(await page.evaluate(() => { const s = window.determine.stage; return [s.blast, s.particles.busy(s.time), s.flash]; })).toEqual([null, false, 0]);
  await expect(page.getByRole('button', { name: 'Take it back' })).toBeVisible();
});

test('everyone turns up for the photo in Defuse', async ({ page }) => {
  await visit(page); await dive(page, 'Easy', 'Defuse'); await openFirst(page);
  await page.evaluate(async () => { const { session } = window.determine, g = session.game; for (const c of g.topo.cells) if (g.mines[c]) { session.secondary(c); await new Promise((r) => setTimeout(r, 60)); } });
  expect(await app(page, 'status')).toBe('won');
  await expect(page.getByRole('heading', { name: 'All clear' })).toBeVisible({ timeout: 8000 });
  expect(await page.evaluate(() => { const s = window.determine.stage; return [s.photo.filter((p: number) => p === 1).length, s.shown.filter((x: number) => x === 0 || x === 2).length]; })).toEqual([10, 0]);
});

test('a click while the view turns by itself opens nothing', async ({ page }) => {
  await visit(page); await dive(page); await openFirst(page);
  const before = await state(page);
  await page.evaluate(() => { const r = window.determine.stage.rig; r.face(r.yaw + 2, 0.5); });
  await page.mouse.click(720, 450);
  expect(await state(page)).toBe(before);
  await settle(page);
  await page.mouse.move(724, 452);
  expect(await page.evaluate(() => window.determine.stage.rig.turning)).toBe(false);
});

test('no visible pixel of a number ever opens a cube', async ({ page }) => {
  test.setTimeout(80_000);
  await page.setViewportSize({ width: 360, height: 640 });
  await visit(page, { settings: { theme: 'classic' } });
  let looked = 0;
  for (let round = 0; round < 6; round++) {
    await page.evaluate((r) => { const s = window.determine.session; if (r % 2) s.free('easy', 'block', 'classic'); else s.mission(4); }, round);
    await page.evaluate(() => { const s = window.determine.session; s.primary(s.game.topo.cells.at(-1)); });
    await expect.poll(() => app(page, 'status')).toBe('playing');
    await settle(page);
    await page.evaluate(() => window.determine.session.askHint());
    await settle(page);
    await page.waitForTimeout(400);
    const png = (await page.screenshot()).toString('base64');
    const wrong = await page.evaluate(async (png) => {
      const { stage, session } = window.determine;
      const img = await createImageBitmap(await (await fetch('data:image/png;base64,' + png)).blob());
      const c = new OffscreenCanvas(innerWidth, innerHeight).getContext('2d')!;
      c.drawImage(img, 0, 0, innerWidth, innerHeight);
      const bad: number[][] = [];
      let seen = 0;
      const px = c.getImageData(0, 0, innerWidth, innerHeight).data;
      // The blue of a 1 appears nowhere else on the board.
      for (let y = 70; y < innerHeight - 170; y++) for (let x = 0; x < innerWidth - 72; x++) {
        const o = (y * innerWidth + x) * 4;
        if (Math.abs(px[o]! - 10) + Math.abs(px[o + 1]! - 31) + Math.abs(px[o + 2]! - 240) > 50) continue;
        seen++;
        const hit = stage.pick(((x + 0.5) / innerWidth) * 2 - 1, 1 - ((y + 0.5) / innerHeight) * 2);
        if (hit >= 0 && session.game.state[hit] !== 1) bad.push([x, y, hit]);
      }
      return { seen, bad: bad.slice(0, 5) };
    }, png);
    expect(wrong.bad).toEqual([]);
    looked += wrong.seen;
  }
  expect(looked).toBeGreaterThan(100);
});

test('the lesson cannot be lost: peeled layers come back, and only the big number counts', async ({ page }) => {
  await visit(page);
  await page.getByRole('button', { name: /Learn to play/ }).click();
  await settle(page);
  await page.keyboard.press('e'); await page.keyboard.press('e');
  await page.mouse.move(720, 400); await page.mouse.down(); await page.mouse.move(980, 430, { steps: 6 }); await page.mouse.up();
  await expect(page.getByRole('heading', { name: 'Open a cube' })).toBeVisible();
  expect(await app(page, 'peel')).toBe(0);
  await settle(page);
  const start = (await find(page, 63))!;
  await page.mouse.click(start.x, start.y);
  await expect(page.getByRole('heading', { name: 'Read a number' })).toBeVisible();
  await settle(page);
  const other = await game<number>(page, (g, s) => g.topo.cells.find((c: number) => g.state[c] === 1 && g.values[c] && !s.hintBecause.has(c)));
  await page.evaluate((c) => window.determine.session.primary(c), other);
  await expect(page.getByText('Click the big number.')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Read a number' })).toBeVisible();
});

test('a hint leaves when its cubes are peeled away', async ({ page }) => {
  await visit(page); await dive(page); await openFirst(page);
  await page.keyboard.press('h');
  await expect(page.getByRole('button', { name: 'Dismiss hint' })).toBeVisible();
  for (let k = 0; k < 4; k++) await page.keyboard.press('e');
  const stale = await page.evaluate(() => { const { stage, app } = window.determine, h = app.hint.value; return h ? [...h.cells, ...h.because].some((c: number) => stage.isPeeled(c)) : false; });
  expect(stale).toBe(false);
});

test('opening a cube the hint calls a mine flags it instead', async ({ page }) => {
  await visit(page); await dive(page); await openFirst(page);
  const cell = await page.evaluate(() => {
    const { session, app } = window.determine, g = session.game;
    for (let k = 0; k < 60 && !g.over; k++) {
      session.askHint();
      const h = app.hint.value;
      if (h.kind === 'mine') { session.primary(h.cells[0]); return h.cells[0]; }
      session.primary(h.cells[0]);
    }
    return -1;
  });
  expect(cell).toBeGreaterThanOrEqual(0);
  expect(await app(page, 'status')).toBe('playing');
  expect(await game(page, `(g) => g.state[${cell}]` as never)).toBe(2);
});
