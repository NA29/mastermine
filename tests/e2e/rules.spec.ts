import { expect, test, type Page } from '@playwright/test';
import { app, dive, game, settle, visit } from './helpers';

/* What the game does for the player, what it leaves to them, and what that costs. */

const quick = { motion: 'reduced', volume: 0 };
const deal = async (page: Page, level = 'easy', first = 62) => {
  await page.evaluate(([l, c]) => { const { session } = window.determine; session.free(l, 'block', 'classic'); session.primary(c); }, [level, first] as const);
  await expect.poll(() => app(page, 'status')).toBe('playing');
  await settle(page);
};
/** Cubes that glow or are lit up. */
const lit = (page: Page) => game<number>(page, (_g, s) => [...s.glT].filter((x: number) => x > 0).length);
/** Flag mines and open safe cubes by the rules, up to a share of the block. */
const work = (page: Page, upTo: number) => page.evaluate((upTo) => {
  const { session: s } = window.determine, g = s.game;
  for (const c of g.topo.cells) { if (g.over || g.progress >= upTo) break; if (!g.state[c]) (g.mines[c] ? s.secondary(c) : s.primary(c)); }
}, upTo);
const spent = (page: Page) => game<number>(page, (g, s) => g.topo.cells.filter((c: number, k: number) => g.state[c] === 1 && g.values[c] && s.snT[k] > 0 && g.topo.neighbors[c].every((n: number) => g.state[n])).length);

test('by default numbers are only numbers: nothing lights up and a click goes to the cube behind', async ({ page }) => {
  await visit(page, { settings: quick });
  await deal(page);
  // Somewhere a number is drawn right in front of a closed cube.
  const at = await page.evaluate(() => {
    const { stage, session } = window.determine, g = session.game;
    for (const c of g.topo.cells) {
      if (g.state[c] !== 1 || !g.values[c] || !stage.reachable(c)) continue;
      const p = stage.project(c), hit = stage.pick((p.x / innerWidth) * 2 - 1, 1 - (p.y / innerHeight) * 2);
      if (hit >= 0 && document.elementFromPoint(p.x, p.y)?.id === 'stage') return { x: p.x, y: p.y, number: c, hit };
    }
    return null;
  });
  expect(at).not.toBeNull();
  expect(await game(page, `(g) => g.state[${at!.hit}]` as never)).toBe(0);
  await page.mouse.move(at!.x, at!.y);
  await expect.poll(() => page.evaluate(() => window.determine.stage.hovered)).toBe(at!.hit);
  expect(await lit(page)).toBe(1);
  await page.keyboard.press('z');
  expect(await page.evaluate(() => window.determine.stage.focus)).toBe(-1);
  await page.mouse.click(at!.x, at!.y, { button: 'right' });
  expect(await game(page, `(g) => g.state[${at!.hit}]` as never)).toBe(2);
  // Not even by the rules behind the pointer.
  const before = await game<number>(page, (g) => g.progress);
  await page.evaluate(() => { const { session: s } = window.determine, g = s.game; for (const c of g.topo.cells) if (g.state[c] === 1) { s.primary(c); s.secondary(c); } });
  expect(await game<number>(page, (g) => g.progress)).toBe(before);
  expect(await app(page, 'minesLeft')).toBe(9);
  expect(await app(page, 'helped')).toBe(false);
});

test('a flag can open around finished numbers and spread, and then there is no record', async ({ page }) => {
  const errors = await visit(page, { settings: { ...quick, around: 'flag' } });
  await deal(page, 'hard', 555);
  const r = await page.evaluate(() => {
    const { session: s } = window.determine, g = s.game;
    let biggest = 0, opened = 0;
    for (const c of g.topo.cells) {
      if (g.over || !g.mines[c] || g.state[c] || !g.topo.neighbors[c].some((n: number) => g.state[n] === 1)) continue;
      const was = g.safeRemaining; s.secondary(c); const n = was - g.safeRemaining;
      biggest = Math.max(biggest, n); opened += n;
    }
    return { biggest, opened, status: g.status, moves: s.steps.length };
  });
  expect(r.biggest).toBeGreaterThan(15);
  expect(r.opened).toBeGreaterThan(100);
  expect(await app(page, 'helped')).toBe(true);
  await work(page, 1);
  await expect(page.getByText('With help, so no record')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Challenge a friend' })).toHaveCount(0);
  expect(await page.evaluate(() => window.determine.app.own.value.entries['hard block classic'])).toMatchObject({ won: 1, best: null });
  expect(errors).toEqual([]);
});

test('help switched on for a moment counts, even after a reload', async ({ page }) => {
  await visit(page, { settings: quick });
  await deal(page);
  await page.evaluate(() => { const { set } = window.determine.app; set('highlight', true); set('highlight', false); });
  await work(page, 0.95);
  await page.reload();
  await page.getByRole('button', { name: /Continue/ }).click();
  expect(await app(page, 'helped')).toBe(true);
  await work(page, 1);
  await expect(page.getByText('With help, so no record')).toBeVisible();
  // The next one is clean again.
  await deal(page);
  expect(await app(page, 'helped')).toBe(false);
});

test('finished numbers go away unless told to stay', async ({ page }) => {
  await visit(page, { settings: quick });
  await deal(page, 'medium', 171);
  // The first click alone can open most of the block, and then little has been flagged.
  await work(page, 0.97);
  await settle(page);
  expect(await spent(page)).toBe(0);
  await page.evaluate(() => window.determine.app.set('tidy', false));
  expect(await spent(page)).toBeGreaterThan(5);
  await page.evaluate(() => window.determine.app.set('tidy', true));
  expect(await spent(page)).toBe(0);
  expect(await app(page, 'helped')).toBe(false);
});

test('competitive: no help whatever the settings say, and its own best times', async ({ page }) => {
  // Nothing chosen: this is how a new game comes.
  await visit(page, { settings: { ...quick, easy: undefined, highlight: true, around: 'flag' }, taught: { yes: true } });
  await page.getByRole('button', { name: /New game/ }).click();
  await expect(page.getByRole('radio', { name: 'Competitive', exact: true })).toBeChecked();
  await expect(page.getByText(/No hints, nothing taken back/)).toBeVisible();
  await page.getByRole('radio', { name: /^Easy (?!mode)/ }).click();
  await page.getByRole('button', { name: 'Play', exact: true }).click();
  await expect(page.locator('.where')).toHaveText('Easy block');
  await settle(page);
  await page.mouse.click(640, 400);
  await expect.poll(() => app(page, 'status')).toBe('playing');
  await expect(page.getByRole('button', { name: 'Hint' })).toHaveCount(0);
  await page.keyboard.press('h');
  expect(await app(page, 'hint')).toBeNull();
  await page.evaluate(() => { const { session: s } = window.determine, g = s.game; for (const c of g.topo.cells) if (g.state[c] === 1) { s.primary(c); s.secondary(c); } });
  expect(await app(page, 'minesLeft')).toBe(10);
  await work(page, 0.95);
  expect(await spent(page)).toBeGreaterThan(5);
  await work(page, 1);
  await expect(page.getByText('New best time')).toBeVisible();
  const e = await page.evaluate(() => window.determine.app.own.value.entries);
  expect(Object.keys(e)).toEqual(['easy block classic strict']);

  // Losing is losing, also after a reload.
  await page.getByRole('button', { name: 'New board' }).last().click();
  await settle(page);
  await page.evaluate(() => window.determine.session.primary(62));
  await expect.poll(() => app(page, 'status')).toBe('playing');
  await page.evaluate(() => { const s = window.determine.session, g = s.game; s.primary(g.topo.cells.find((c: number) => g.mines[c])); });
  await expect(page.getByRole('button', { name: 'Show the mines' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Take it back' })).toHaveCount(0);
  await page.evaluate(() => window.determine.session.rewind());
  expect(await app(page, 'status')).toBe('lost');
  await page.reload();
  await expect(page.getByRole('button', { name: /New game/ })).toBeVisible();
  await expect(page.getByRole('button', { name: /Continue/ })).toHaveCount(0);
  await page.getByRole('button', { name: 'Stats' }).click();
  await expect(page.getByRole('rowheader', { name: 'Easy block', exact: true })).toBeVisible();
});

test('dailies and challenges leave the help off', async ({ page }) => {
  await visit(page, { settings: { ...quick, highlight: true, around: 'click' } });
  await page.evaluate(() => window.determine.session.daily(true));
  await expect.poll(() => app(page, 'status')).toBe('playing');
  expect(await app(page, 'aids')).toEqual({ light: false, around: 'off', tidy: false });
  await page.evaluate(() => { const { session: s } = window.determine; s.challenge({ spec: { shape: 'block', dims: [5, 5, 5], mines: 8, mode: 'classic', seed: 5, noGuess: true }, start: 3, seconds: 9, name: '' }); });
  await expect.poll(() => app(page, 'status')).toBe('playing');
  expect(await app(page, 'aids')).toEqual({ light: false, around: 'off', tidy: false });
  expect(await app(page, 'helped')).toBe(false);
  // Neither carries over into the next normal game.
  await deal(page);
  expect(await app(page, 'aids')).toEqual({ light: true, around: 'click', tidy: true });
});

test('a crack leads to the cube behind it, which shows its outline', async ({ page }) => {
  await visit(page, { settings: quick });
  await page.getByRole('button', { name: /New game/ }).click();
  await page.getByRole('radio', { name: /^Medium/ }).click();
  await page.getByRole('button', { name: 'Play', exact: true }).click();
  await settle(page);
  const outline = () => page.evaluate(() => window.determine.stage.reticle.on);
  await page.mouse.move(640, 400);
  await page.waitForTimeout(80);
  expect(await outline()).toBe(false);
  const crack = await page.evaluate(() => {
    const { stage } = window.determine, at = (x: number, y: number, blunt = false) => stage.pick((x / innerWidth) * 2 - 1, 1 - (y / innerHeight) * 2, blunt);
    for (let y = 250; y < 600; y++) for (let x = 450; x < 850; x++) {
      const c = at(x, y), front = at(x, y, true);
      if (c >= 0 && c !== front && at(x + 1, y) === c && at(x, y + 1) === c) return { x, y, c, front };
    }
    return null;
  });
  expect(crack).not.toBeNull();
  await page.mouse.move(crack!.x, crack!.y);
  await expect.poll(outline).toBe(true);
  const marks = () => page.evaluate(() => { const { reticle } = window.determine.stage; return { on: reticle.on, red: reticle.red, flag: reticle.ghost.visible }; });
  expect(await marks()).toEqual({ on: true, red: 0, flag: false });
  expect(await page.evaluate(() => window.determine.stage.hovered)).toBe(crack!.c);
  await page.mouse.click(crack!.x, crack!.y, { button: 'right' });
  expect(await game(page, (g) => g.topo.cells.filter((c: number) => g.state[c] === 2))).toEqual([crack!.c]);
  await expect.poll(marks).toEqual({ on: true, red: 1, flag: true });
});

test('only a cube that hardly shows gets marks', async ({ page }) => {
  await visit(page, { settings: quick });
  await deal(page, 'hard', 555);
  await work(page, 0.5);
  await settle(page);
  // Boards are random, so turn until both are in view. One with its middle covered but a face in plain view, and one of which only a strip shows.
  const look = () => page.evaluate(() => {
    const { stage, session } = window.determine, g = session.game, eye = stage.rig.camera.position, found: ({ x: number; y: number; c: number } | undefined)[] = [undefined, undefined];
    for (let y = 150; y < 650; y += 2) for (let x = 300; x < 1000; x += 2) {
      const pick = (x: number, y: number) => stage.pick((x / innerWidth) * 2 - 1, 1 - (y / innerHeight) * 2), c = pick(x, y);
      if (c < 0 || g.state[c] || pick(x + 1, y) !== c || pick(x, y + 1) !== c || document.elementFromPoint(x, y)?.id !== 'stage') continue;
      const d = eye.clone().sub(stage.place(stage.slot[c], eye.clone())).normalize(), covered = stage.ray(c, [d.x, d.y, d.z], true).length > 0, shows = stage.showing(stage.slot[c]);
      if (covered && shows > 0.35) found[0] ??= { x, y, c };
      if (shows > 0 && shows < 0.2) found[1] ??= { x, y, c };
    }
    return found;
  });
  let [plain, strip] = await look();
  for (let k = 1; k < 8 && !(plain && strip); k++) {
    await page.evaluate((k) => window.determine.stage.rig.face(k * 0.8, 0.5), k);
    await settle(page);
    [plain, strip] = await look();
  }
  const now = () => page.evaluate(() => { const { stage: s } = window.determine; return { cell: s.hovered, marks: s.reticle.on, lit: s.gl[s.slot[s.hovered]] > 0.5 }; });
  await page.mouse.move(plain!.x, plain!.y);
  await expect.poll(now).toEqual({ cell: plain!.c, marks: false, lit: true });
  await page.mouse.move(strip!.x, strip!.y);
  await expect.poll(now).toEqual({ cell: strip!.c, marks: true, lit: true });
});

test('numbers in front cover those behind, and none go missing', async ({ page }) => {
  await visit(page, { settings: quick });
  await dive(page, 'Hard');
  await page.evaluate(() => window.determine.session.primary(555));
  await expect.poll(() => app(page, 'status')).toBe('playing');
  await settle(page);
  for (const yaw of [0.3, 1.4, 2.9]) {
    await page.evaluate((y) => window.determine.stage.rig.face(y, 0.3), yaw);
    await settle(page);
    const r = await page.evaluate(() => {
      const { stage: s, session } = window.determine, g = session.game, c = s.rig.camera.matrixWorld.elements;
      const p = s.numbers.geometry.getAttribute('iPos').array, n = s.numbers.geometry.instanceCount, deep = Array.from({ length: n }, (_, k) => p[k * 4] * c[8] + p[k * 4 + 1] * c[9] + p[k * 4 + 2] * c[10]);
      return { drawn: n, sorted: deep.every((d: number, k: number) => !k || d >= deep[k - 1]! - 1e-4), live: g.topo.cells.filter((x: number) => g.state[x] === 1 && g.values[x] && g.topo.neighbors[x].some((y: number) => !g.state[y])).length };
    });
    expect(r.drawn).toBe(r.live);
    expect(r.sorted).toBe(true);
  }
});

test('moving in leads through the cubes in front', async ({ page }) => {
  await visit(page, { settings: quick });
  await deal(page, 'hard', 555);
  await work(page, 0.3);
  await settle(page);
  const seen = () => page.evaluate(() => { const { stage } = window.determine; return { glass: stage.through.length, hit: stage.pick(0, 0) }; });
  const far = await seen();
  // Away from the block, everything is solid.
  expect(far.glass).toBe(0);
  expect(far.hit).toBeGreaterThanOrEqual(0);
  await page.evaluate(() => { const { stage } = window.determine; stage.rig.zoomBy(0.01); });
  await settle(page);
  const near = await seen();
  expect(near.glass).toBeGreaterThan(far.glass);
  expect(near.hit).not.toBe(far.hit);
  // What a click reaches is a cube that is still there to be seen.
  const [first, now, least] = await page.evaluate(([a, b]) => {
    const { stage } = window.determine, { rig } = stage, away = (c: number) => { const p = stage.place(stage.slot[c], rig.camera.position.clone()).applyMatrix4(rig.camera.matrixWorldInverse); return -p.z; };
    return [away(a), b < 0 ? Infinity : away(b), rig.closest * 0.8];
  }, [far.hit, near.hit]);
  expect(first).toBeLessThan(least);
  expect(now).toBeGreaterThan(least);
});

test('flags keep their size, and fade once nothing undecided is near them', async ({ page }) => {
  await visit(page, { settings: { ...quick, easy: false } });
  await deal(page, 'hard', 555);
  await work(page, 0.8);
  await settle(page);
  const { done, all, wrong } = await page.evaluate(() => {
    const { stage, session } = window.determine, g = session.game, near = g.topo.neighbors;
    const flags = g.topo.cells.filter((c: number) => g.state[c] === 2), closed = (c: number) => g.state[c] === 0;
    // Done: no closed cube touches it, and none touches any number beside it.
    const done = (c: number) => !near[c].some((n: number) => closed(n) || (g.state[n] === 1 && g.values[n] && near[n].some(closed)));
    return { done: flags.filter(done).length, all: flags.length, wrong: flags.filter((c: number) => stage.sc[stage.slot[c]] !== 1 || (stage.faint[stage.slot[c]] > 0.9) !== done(c)) };
  });
  expect(done).toBeGreaterThan(0);
  expect(all).toBeGreaterThan(done);
  expect(wrong).toEqual([]);
  // A faint flag lets clicks through to a closed cube, and can be taken away where there is none behind it.
  const seen = await page.evaluate(() => {
    const { stage, session } = window.determine, g = session.game, out = { through: 0, blocked: 0, at: null as null | { x: number; y: number } };
    for (const c of g.topo.cells) {
      if (g.state[c] !== 2 || !stage.done[stage.slot[c]]) continue;
      const p = stage.project(c), hit = stage.pick((p.x / innerWidth) * 2 - 1, 1 - (p.y / innerHeight) * 2);
      if (hit === c) { if (document.elementFromPoint(p.x, p.y)?.id === 'stage') out.at = { x: p.x, y: p.y }; }
      else if (stage.done[stage.slot[hit]]) out.blocked++;
      else out.through++;
    }
    return out;
  });
  expect(seen.through + seen.blocked + (seen.at ? 1 : 0)).toBeGreaterThan(0);
  if (seen.at) {
    const before = await app(page, 'minesLeft');
    await page.mouse.click(seen.at.x, seen.at.y, { button: 'right' });
    expect(await app(page, 'minesLeft')).toBe(before + 1);
  }
});

test('a second click where a flag was just placed still means that flag', async ({ page }) => {
  await visit(page, { settings: quick });
  // Everything is open or flagged except one mine: flagging a mine far from it is done with at once.
  await deal(page, 'medium', 171);
  const at = await page.evaluate(() => {
    const { stage, session } = window.determine, g = session.game, near = g.topo.neighbors, pick = (x: number, y: number) => stage.pick((x / innerWidth) * 2 - 1, 1 - (y / innerHeight) * 2);
    for (const c of g.topo.cells) if (!g.over && g.progress < 0.9 && !g.mines[c] && !g.state[c]) session.primary(c);
    const mines = g.topo.cells.filter((c: number) => g.mines[c]);
    for (const c of mines) {
      const p = stage.project(c), x = Math.round(p.x), y = Math.round(p.y);
      if (g.state[c] || pick(x, y) !== c || document.elementFromPoint(x, y)?.id !== 'stage') continue;
      // Flag what is around, two steps wide, so that this one is the last thing in question here.
      const zone = new Set<number>(near[c].flatMap((n: number) => [n, ...near[n]]));
      for (const n of zone) if (n !== c && !g.state[n]) (g.mines[n] ? session.secondary(n) : session.primary(n));
      if (g.over) return null;
      return { x, y, c };
    }
    return null;
  });
  expect(at).not.toBeNull();
  await page.waitForTimeout(450);
  const state = () => page.evaluate((c) => { const { session, stage } = window.determine; return [session.game.state[c], session.game.progress, stage.done[stage.slot[c]]]; }, at!.c);
  const [, open] = await state();
  await page.mouse.click(at!.x, at!.y, { button: 'right' });
  await settle(page);
  expect(await state()).toEqual([2, open, 1]);
  // Opening is refused, and so nothing behind it opens either.
  await page.mouse.click(at!.x, at!.y);
  expect((await state()).slice(0, 2)).toEqual([2, open]);
  await page.mouse.click(at!.x + 1, at!.y, { button: 'right' });
  expect((await state()).slice(0, 2)).toEqual([0, open]);
});
