import { createHmac, randomBytes } from 'node:crypto';
import { expect, test, type APIRequestContext, type APIResponse, type Browser, type Page } from '@playwright/test';
import type { OwnerBoard } from '../../src/admin/wire';
import { app, game, pose, visit } from './helpers';

const API = 'http://localhost:4210';
/** Open every safe cube that is left, one move at a time, at a pace a person could manage. */
const clear = (page: Page, pause = 0, upTo = 1) => page.evaluate(async ([pause, upTo]) => {
  const s = window.mastermine.session, g = s.game;
  for (const c of g.topo.cells) {
    if (g.over || g.progress >= upTo!) break;
    if (g.mines[c] || g.state[c]) continue;
    s.primary(c);
    if (pause) await new Promise((r) => setTimeout(r, pause));
  }
}, [pause, upTo]);
const start = async (page: Page, level = 'easy', shape = 'block', mode = 'classic') => {
  await page.evaluate(([l, s, m]) => { const { session } = window.mastermine; session.free(l, s, m); session.primary(session.game.topo.cells[3]); }, [level, shape, mode]);
  await expect.poll(() => app(page, 'status')).toBe('playing');
};
const blowUp = (page: Page) => page.evaluate(() => { const s = window.mastermine.session, g = s.game; s.primary(g.topo.cells.find((c: number) => g.mines[c] && !g.state[c])); });
const mines = (page: Page) => page.evaluate(() => window.mastermine.session.game.topo.cells.filter((c: number) => window.mastermine.session.game.mines[c]).join());
const fresh = async (browser: Browser, seed: Record<string, unknown> = {}) => {
  const c = await browser.newContext({ viewport: { width: 1280, height: 800 }, permissions: ['clipboard-read', 'clipboard-write'] }), page = await c.newPage();
  const errors = await visit(page, seed);
  return { page, errors, context: c };
};
const quick = { motion: 'reduced', volume: 0 };
const pasted = (page: Page) => page.evaluate(() => navigator.clipboard.readText());

test('a challenge link carries the exact board and the time to beat', async ({ browser }) => {
  const a = await fresh(browser, { settings: { ...quick, nick: 'Ana', easy: false } });
  await start(a.page, 'easy', 'sphere');
  const laid = await mines(a.page);
  await clear(a.page);
  await a.page.getByRole('button', { name: 'Challenge a friend' }).click();
  await expect(a.page.getByText('Copied.')).toBeVisible();
  const text = await pasted(a.page), url = /https?:\S+/.exec(text)![0];
  expect(text).toMatch(/^I cleared this block in \d:\d\d\.\d\. Same mines, your turn:\n/);

  const b = await fresh(browser, { settings: quick });
  await b.page.goto(url.replace('/#', '/?test#'));
  await expect(b.page.getByRole('heading', { name: /^Ana cleared this block in/ })).toBeVisible();
  expect(new URL(b.page.url()).hash).toBe('');
  await b.page.getByRole('button', { name: 'Play', exact: true }).last().click();
  await expect.poll(() => app(b.page, 'status')).toBe('playing');
  expect(await mines(b.page)).toBe(laid);
  // Unfinished, it waits like any other game.
  await b.page.reload();
  await b.page.getByRole('button', { name: /Continue.*Challenge/ }).click();
  await clear(b.page);
  await expect(b.page.getByText(/You won by|slower than theirs|Exactly the same/)).toBeVisible();
  await expect(b.page.getByRole('button', { name: 'Send it back' })).toBeVisible();
  // It cannot leave a personal best: it was somebody else's board.
  expect(await b.page.evaluate(() => window.mastermine.app.log.value.entries.challenge.best)).toBeNull();

  await b.page.evaluate(() => { location.hash = '#beat=999~0~5-5-5~10~c~1~5~3~1e~'; });
  await expect(b.page.getByText(/older version of the game/)).toBeVisible();
  await b.page.evaluate(() => { location.hash = '#beat=<img src=x>'; });
  await expect(b.page.getByText('That link is damaged.')).toBeVisible();
  expect([...a.errors, ...b.errors]).toEqual([]);
});

test('taking a loss back costs the record', async ({ page }) => {
  const errors = await visit(page, { settings: quick });
  await start(page, 'medium');
  await blowUp(page);
  await page.getByRole('button', { name: 'Take it back' }).click();
  expect(await app(page, 'status')).toBe('playing');
  // Cubes that have only just come back ignore clicks for a moment.
  await page.waitForTimeout(500);
  await clear(page);
  await expect(page.getByText('With help, so no record')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Challenge a friend' })).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('pace, efficiency and something new to wear', async ({ page }) => {
  const pace = Array.from({ length: 20 }, (_, k) => 100 + k), e = { played: 4, won: 4, best: 130, streak: 4, bestStreak: 4, pace };
  const errors = await visit(page, { settings: quick, log: { entries: { 'easy block classic': e } } });
  await start(page);
  await clear(page, 0, 0.9);
  await expect(page.locator('.pace')).toHaveText(/^1\d\d s ahead of your best$/);
  await clear(page);
  await expect(page.getByText('New best time')).toBeVisible();
  await expect(page.locator('.sums')).toHaveText(/Fewest, no flags\d+Moves\d+Efficiency\d+%Speed[\d.]+\/s/);
  const own = await page.evaluate(() => window.mastermine.app.log.value.entries['easy block classic']);
  expect(own).toMatchObject({ played: 5, won: 5 });
  expect(own.pace).toHaveLength(20);
  expect(own.best).toBeLessThan(130);
  await page.getByText('New in Settings: Crate').getByRole('button', { name: 'Use it' }).click();
  await expect.poll(() => app(page, 'cubeId')).toBe('crate');
  await page.evaluate(() => { window.mastermine.app.panel.value = 'settings'; });
  await expect(page.getByRole('radio', { name: 'Crate' })).toBeChecked();
  await expect(page.getByRole('radio', { name: /Steel/ })).toBeDisabled();
  await expect(page.getByRole('radio', { name: /Paper.*Clear 8 missions/ })).toBeDisabled();
  // Asking for something that was never earned gets the default.
  await page.evaluate(() => window.mastermine.app.set('theme', 'radar'));
  expect(await app(page, 'themeId')).not.toBe('radar');
  expect(errors).toEqual([]);
});

test('the daily ranks one honest try', async ({ page }) => {
  // Played at a pace the server believes. Sunday's board is the biggest and takes the longest.
  test.setTimeout(120_000);
  await visit(page, { settings: quick });
  await page.getByRole('button', { name: /Daily/ }).click();
  await page.getByRole('button', { name: 'Play', exact: true }).last().click();
  await expect.poll(() => page.evaluate(() => window.mastermine.app.run.value.ticket)).toMatch(/^[0-9a-f]{32}$/);
  // The receipt has to survive a reload.
  await clear(page, 90, 0.3);
  await page.reload();
  await page.getByRole('button', { name: /Daily.*In progress/ }).click();
  await page.getByRole('button', { name: 'Continue' }).last().click();
  await clear(page, 90);
  await expect(page.getByText(/^Place \d+ of \d+ today\. Add a name/)).toBeVisible();
  await page.getByRole('button', { name: 'Leaderboard' }).click();
  const box = page.getByRole('textbox', { name: 'Name on the leaderboard' }), mine = page.locator('.ranks [data-you=true]');
  // Shortcuts stay out of the way of typing.
  const loud = await page.evaluate(() => window.mastermine.app.settings.value.volume);
  await box.click(); await page.keyboard.type('mnfh');
  expect(await page.evaluate(() => window.mastermine.app.settings.value.volume)).toBe(loud);
  await expect(box).toHaveValue('mnfh');
  await box.fill('Hitler'); await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByText('Please pick another name.')).toBeVisible();
  await box.fill('  Mia  <3 '); await page.getByRole('button', { name: 'Save' }).click();
  await expect(mine).toContainText('Mia 3');
  await page.getByRole('radio', { name: 'Yesterday' }).click();
  // That board belongs to another day, whoever is on it.
  await expect(page.getByText(/^Nobody tried it\.|tried it, /).or(page.locator('.ranks')).first()).toBeVisible();
  await expect(mine).toHaveCount(0);
  await page.getByRole('radio', { name: 'Today' }).click();
  await page.getByRole('button', { name: 'Play again' }).click();
  await expect.poll(() => app(page, 'status')).toBe('playing');
  await clear(page);
  await expect(page.getByText('Your first try has been used, so this one is just for you.')).toBeVisible();
});

test('the leaderboard always says how many have tried', async ({ page }) => {
  let tried = 0, cleared = 0;
  await page.route('**/api/daily/*', (r) => r.fulfill({ json: { day: r.request().url().split('/').pop(), tried, cleared, rows: [], you: null, state: 'new' } }));
  await visit(page, { settings: quick });
  const says = async (line: string) => {
    await page.getByRole('button', { name: /Daily/ }).click();
    await expect(page.getByText(line, { exact: true })).toBeVisible();
  };
  await says('Nobody has tried it yet.');
  await page.getByRole('radio', { name: 'Yesterday' }).click();
  await expect(page.getByText('Nobody tried it.', { exact: true })).toBeVisible();
  for (const [n, m, line] of [[1, 0, '1 player has tried it, but nobody has cleared it.'], [14, 0, '14 players have tried it, but nobody has cleared it.'], [14, 3, '14 players have tried it, 3 cleared it.']] as const) {
    [tried, cleared] = [n, m];
    await page.getByRole('button', { name: 'Close' }).click();
    await says(line);
  }
});

test('the daily refuses made-up results', async ({ page, request }) => {
  await visit(page, { settings: quick });
  // A correct solution, taken from a game played out of the server's sight.
  const { day, steps, chorded } = await page.evaluate(async () => {
    const { session: s, app } = window.mastermine;
    await fetch('about:blank').catch(() => {});
    // On a slow machine time passes between any two looks at the clock.
    const real = Date.now; let late = 0;
    Date.now = () => real() + ++late;
    s.daily(true);
    while (app.status.value !== 'playing') await new Promise((r) => setTimeout(r, 30));
    const g = s.game, mines = g.topo.cells.filter((c: number) => g.mines[c]);
    for (const c of g.topo.cells) if (!g.over && !g.mines[c] && !g.state[c]) s.primary(c);
    // The same board, with one click on a number along the way.
    const steps = s.steps.map((x: number[]) => [...x]), start = steps[0][2], h = new g.constructor(g.spec), chorded: number[][] = [];
    const did = (act: number, c: number) => { if (!h.over && (act ? h.markAll(c) : h.open(c)).length) chorded.push([0, act, c]); };
    h.place(mines, true); did(0, start);
    const n = g.topo.cells.find((c: number) => h.state[c] === 1 && h.values[c])!;
    for (const c of h.hiddenAround(n)) if (!h.mines[c]) did(0, c);
    did(3, n);
    for (const c of g.topo.cells) if (!h.mines[c]) did(0, c);
    Date.now = real;
    return { day: app.today.value, steps, chorded: h.status === 'won' ? chorded : [] };
  });
  expect(steps[0]![0]).toBe(0);
  const version = 1, id = () => [...crypto.getRandomValues(new Uint8Array(16))].map((b) => b.toString(16).padStart(2, '0')).join('');
  const attempt = async (alter: (s: number[][]) => unknown, twice = false) => {
    const headers = { origin: API, 'x-player': id() };
    const { ticket } = await (await request.post('/api/daily/start', { headers, data: { day, version } })).json();
    expect(await (await request.post('/api/daily/start', { headers, data: { day, version } })).json()).toEqual({ error: 'used' });
    const finish = () => request.post('/api/daily/finish', { headers, data: { day, version, ticket, steps: alter(steps.map((x: number[]) => [...x])) } });
    if (twice) await finish();
    return (await (await finish()).json()).error;
  };
  const paced = (ms: number) => (s: number[][]) => s.map(([, a, c], k) => [k * ms, a, c]);
  expect(await attempt((s) => s)).toBe('speed');
  expect(await attempt(paced(20))).toBe('speed');
  expect(await attempt(paced(1000))).toBe('clock');
  expect(await attempt((s) => paced(90)(s.slice(1)))).toBe('moves');
  expect(await attempt((s) => { const x = paced(90)(s); [x[2], x[3]] = [x[3]!, x[2]!]; return x; })).toBe('moves');
  expect(await attempt((s) => [...paced(90)(s).slice(0, 2), [180, 5, -1], ...s.slice(2).map(([, a, c], k) => [180 + k * 90, a, c])])).toBe('help');
  // Moves on a number are for games that are not compared.
  expect(await attempt(() => paced(90)(chorded))).toBe('help');
  expect(await attempt(() => 'all of them')).toBe('moves');
  expect(await attempt(() => Array(7000).fill([0, 1, 5]))).toBe('moves');
  expect(await attempt((s) => s, true)).toBe('ticket');
  const headers = { origin: API, 'x-player': id() };
  expect((await request.post('/api/daily/start', { headers, data: { day: '2031-01-01', version } })).status()).toBe(404);
  expect((await request.post('/api/daily/start', { headers, data: { day, version: 99 } })).status()).toBe(409);
  expect((await request.post('/api/daily/start', { headers: { ...headers, origin: 'https://elsewhere.example' }, data: { day, version } })).status()).toBe(403);
});

test('with no server everything else still works', async ({ page }) => {
  await page.route('**/api/**', (r) => r.fulfill({ status: 200, contentType: 'text/html', body: '<!doctype html>' }));
  const errors = await visit(page, { settings: quick });
  await page.getByRole('button', { name: /Daily/ }).click();
  await expect(page.getByText('This needs a connection. Everything else works without one.')).toBeVisible();
  await page.getByRole('button', { name: 'Play', exact: true }).last().click();
  await expect.poll(() => app(page, 'status')).toBe('playing');
  await clear(page);
  await expect(page.getByText('You were offline, so this one is not on the leaderboard.')).toBeVisible();
  await page.evaluate(() => { window.mastermine.app.panel.value = 'race'; });
  await page.getByRole('button', { name: 'Start a race' }).click();
  await expect(page.getByRole('alert')).toHaveText(/This needs a connection/);
  expect(errors).toEqual([]);
});

test('a race: same mines, a costly mistake, a dropped line, one winner, another round', async ({ browser }) => {
  const [a, b] = await Promise.all([fresh(browser, { settings: { ...quick, nick: 'Ana' } }), fresh(browser, { settings: { ...quick, nick: 'Bo' } })]);
  let cut = () => {};
  await b.page.routeWebSocket(/\/api\/race\//, (ws) => { const server = ws.connectToServer(); cut = () => { void ws.close({ code: 1001 }); void server.close(); }; });
  await a.page.getByRole('button', { name: /Race/ }).click();
  await a.page.getByRole('button', { name: 'Start a race' }).click();
  await a.page.getByRole('button', { name: 'Copy link' }).click();
  const url = /https?:\S+/.exec(await pasted(a.page))![0];
  await expect(a.page.getByRole('button', { name: 'Start', exact: true })).toBeDisabled();
  await b.page.goto(url.replace('/#', '/?test#'));
  await expect(b.page.locator('.racers')).toContainText('AnaHost');
  await a.page.getByRole('radio', { name: 'Ring', exact: true }).click();
  await expect(b.page.getByRole('heading', { name: 'Easy ring' })).toBeVisible();
  await expect(a.page.getByText('Everyone has to be ready.')).toBeVisible();
  await b.page.getByRole('button', { name: 'Ready' }).click();
  await a.page.getByRole('button', { name: 'Start', exact: true }).click();
  for (const { page } of [a, b]) await expect.poll(() => app(page, 'status'), { timeout: 12_000 }).toBe('playing');
  expect(await mines(a.page)).toBe(await mines(b.page));
  await expect(a.page.getByRole('button', { name: 'Hint' })).toHaveCount(0);
  // Neither a hint nor another board.
  await a.page.keyboard.press('h'); await a.page.keyboard.press('n');
  expect(await app(a.page, 'status')).toBe('playing');
  expect(await app(a.page, 'hint')).toBeNull();

  // Bo hits a mine: ten seconds out, then the move is taken back.
  const before = await b.page.evaluate(() => window.mastermine.session.game.progress);
  await blowUp(b.page);
  await expect(b.page.getByText('Mine. Ten seconds.')).toBeVisible();
  const cell = await b.page.evaluate(() => { const s = window.mastermine.session, g = s.game, c = g.topo.cells.find((x: number) => !g.mines[x] && !g.state[x]); s.primary(c); return c; });
  expect(await b.page.evaluate((c) => window.mastermine.session.game.state[c], cell)).toBe(0);

  // Ana's bar moves on Bo's screen.
  await clear(a.page, 30, 0.7);
  await expect.poll(() => b.page.evaluate(() => window.mastermine.race.room.value.players[0].progress)).toBeGreaterThan(0.6);
  await expect(b.page.getByText('Mine. Ten seconds.')).toHaveCount(0, { timeout: 12_000 });
  expect(await b.page.evaluate(() => window.mastermine.session.game.progress)).toBe(before);

  // The line drops and Bo plays on. The moves made meanwhile arrive once it is back.
  cut();
  await expect(b.page.getByText('Connection lost. Trying again...')).toBeVisible();
  await clear(b.page, 0, 0.6);
  await expect(b.page.getByText('Connection lost. Trying again...')).toHaveCount(0);
  const p = await b.page.evaluate(() => window.mastermine.session.game.progress);
  await expect.poll(() => a.page.evaluate(() => window.mastermine.race.room.value.players[1].progress)).toBeCloseTo(p, 5);

  // A reload walks straight back in, with everything done so far.
  await a.page.goto(a.page.url().replace('?test', '?test=2'));
  await expect.poll(() => a.page.evaluate(() => window.mastermine.session.game.progress), { timeout: 9000 }).toBeGreaterThan(0.6);
  await clear(a.page);
  await expect(a.page.getByRole('heading', { name: 'You won the race' })).toBeVisible();
  await expect(a.page.getByRole('button', { name: 'Race again' })).toBeDisabled();
  await clear(b.page);
  await expect(b.page.getByRole('heading', { name: 'Place 2 of 2' })).toBeVisible();
  await a.page.getByRole('button', { name: 'Race again' }).click();
  await expect(b.page.locator('.racers')).toContainText('1 win');
  // The host leaves: somebody else has to be able to start.
  await a.page.getByRole('button', { name: 'Close' }).click();
  await expect(b.page.locator('.racers')).toHaveText(/^Bo.*Host$/);
  expect(new URL(a.page.url()).hash).toBe('');
  expect([...a.errors, ...b.errors].filter((e) => !/WebSocket/.test(e))).toEqual([]);
});

test('a room that never was', async ({ page }) => {
  await visit(page);
  await page.evaluate(() => { location.hash = '#race=ABCDEF'; });
  await expect(page.getByRole('alert')).toHaveText('That race does not exist any more.');
  await page.getByRole('textbox', { name: 'Code' }).fill('l0o');
  await expect(page.getByRole('button', { name: 'Join' })).toBeDisabled();
});

test('counts say what was played, never by whom, and stop when told to', async ({ page, request }) => {
  await pose(page);
  const sent: any[] = [];
  await page.route('**/api/pulse', async (r) => { sent.push(r.request().postDataJSON()); await r.continue(); });
  const hide = (on: boolean) => page.evaluate((on) => { Object.defineProperty(document, 'hidden', { value: on, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); }, on);
  await visit(page, { settings: quick });
  await start(page, 'medium');
  await clear(page, 0, 0.5);
  // One click can open a lot, so this may be well past half.
  const tenth = Math.floor((await game<number>(page, (g) => g.progress)) * 10);
  expect(tenth).toBeGreaterThanOrEqual(5);
  await hide(true);
  await expect.poll(() => sent.flatMap((s) => s.games)).toEqual([{ what: 'start', level: 'medium', tenth: 0 }, { what: 'left', level: 'medium', tenth }]);
  await hide(false);
  await clear(page);
  await hide(true);
  await expect.poll(() => sent.flatMap((s) => s.games.map((g: any) => g.what))).toEqual(['start', 'left', 'back', 'won']);
  expect(JSON.stringify(sent)).not.toMatch(/[0-9a-f]{16}/);
  // Somebody new, and what they began with. Once.
  expect(sent.map((s) => s.first).filter(Boolean)).toEqual(['medium']);
  await hide(false);
  await page.evaluate(() => window.mastermine.app.set('share', false));
  const n = sent.length;
  await start(page);
  await hide(true);
  await page.waitForTimeout(400);
  expect(sent.length).toBe(n);

  // The numbers the owner sees.
  const total = async (what: string) => {
    const r = await request.post('/api/admin/stats', { headers: { origin: API, 'x-admin-key': 'test-key-for-tests' }, data: { days: 1 } });
    return ((await r.json()).rows as { what: string; level: string; detail: string; n: number }[]).filter((x) => `${x.what} ${x.level} ${x.detail}`.startsWith(what)).reduce((n, x) => n + x.n, 0);
  };
  const kinds = ['won mission', 'from - reddit.com', 'first tutorial', 'broke - graphics', 'from - http'], before = await Promise.all(kinds.map(total));
  const one = { visit: { back: false, touch: false, from: 'reddit.com' }, first: 'tutorial', broke: 'graphics', games: [{ what: 'won', level: 'mission', tenth: 0 }, { what: 'won', level: 'mission', tenth: 0 }] };
  for (let k = 0; k < 2; k++) expect((await request.post('/api/pulse', { headers: { origin: API }, data: one })).ok()).toBe(true);
  // A word that is not on the list is dropped.
  await request.post('/api/pulse', { headers: { origin: API }, data: { games: [], visit: { back: true, touch: true, from: 'https://example.com/me' }, first: 'me', broke: 'me' } });
  expect((await Promise.all(kinds.map(total))).map((n, k) => n - before[k]!)).toEqual([4, 2, 2, 2, 0]);
});

test('time is counted while somebody plays, and only then', async ({ page, request }) => {
  await pose(page);
  await page.clock.install();
  const sent: any[] = [];
  await page.route('**/api/pulse', async (r) => { sent.push(r.request().postDataJSON()); await r.fulfill({ json: {} }); });
  const leave = () => page.evaluate(() => { dispatchEvent(new Event('pagehide')); }), wait = (s: number) => page.clock.runFor(s * 1000);
  const total = () => sent.reduce((n, s) => n + (s.time?.medium ?? 0), 0), wiggle = async () => { await page.mouse.move(5, 5); await page.mouse.move(9, 9); };
  await visit(page, { settings: quick });
  await wait(30);
  await start(page, 'medium');
  await wiggle();
  await leave();
  await page.waitForTimeout(200);
  const before = total();
  // An unfinished game counts.
  await wait(20);
  await leave();
  await expect.poll(total).toBeGreaterThanOrEqual(before + 19);
  expect(total()).toBeLessThanOrEqual(before + 23);
  // A pause does not, and neither does a game nobody has touched for a minute.
  await page.evaluate(() => { window.mastermine.app.panel.value = 'pause'; });
  const paused = total();
  await wait(30);
  await leave();
  await page.waitForTimeout(200);
  expect(total()).toBeLessThanOrEqual(paused + 1);
  await page.evaluate(() => { window.mastermine.app.panel.value = null; });
  await wiggle();
  const back = total();
  await wait(200);
  await leave();
  await expect.poll(total).toBeGreaterThanOrEqual(back + 58);
  await page.waitForTimeout(200);
  expect(total()).toBeLessThanOrEqual(back + 64);
  expect(sent.flatMap((s) => Object.keys(s.time ?? {})).every((l) => l === 'medium')).toBe(true);

  const post = async (time: unknown) => (await request.post('/api/pulse', { headers: { origin: API }, data: { games: [], time } })).status();
  expect([await post({ medium: 200, daily: 100 }), await post({ medium: 200, daily: 101 }), await post({ me: 5 }), await post({ easy: -5 }), await post({ easy: 1.5 }), await post(null)]).toEqual([200, 400, 400, 400, 400, 400]);
  const r = await request.post('/api/admin/stats', { headers: { origin: API, 'x-admin-key': 'test-key-for-tests' }, data: { days: 1 } });
  expect((await r.json()).rows.find((x: any) => x.what === 'time' && x.level === 'daily').n).toBeGreaterThanOrEqual(100);
});

test('a device without 3D graphics is counted and told', async ({ page }) => {
  await pose(page);
  const sent: any[] = [];
  await page.route('**/api/pulse', (r) => { sent.push(r.request().postDataJSON()); return r.fulfill({ json: {} }); });
  await page.addInitScript(() => { HTMLCanvasElement.prototype.getContext = () => null; });
  await page.goto('/', { referer: 'https://news.ycombinator.com/' });
  await expect(page.locator('.notice')).toBeVisible();
  await expect.poll(() => sent.map((s) => s.broke).filter(Boolean)).toEqual(['graphics']);
  await expect.poll(() => sent.map((s) => s.visit).filter(Boolean), { timeout: 10_000 }).toEqual([{ back: false, touch: false, from: 'news.ycombinator.com' }]);
});

test('do not track means not counted', async ({ browser }) => {
  const c = await browser.newContext(), page = await c.newPage();
  let sent = 0;
  await page.route('**/api/pulse', (r) => { sent++; return r.fulfill({ json: {} }); });
  await pose(page);
  await page.addInitScript(() => Object.defineProperty(navigator, 'doNotTrack', { value: '1' }));
  await visit(page, { settings: quick });
  await start(page);
  await page.evaluate(() => { dispatchEvent(new Event('pagehide')); });
  await page.waitForTimeout(3500);
  expect(sent).toBe(0);
  await page.evaluate(() => { window.mastermine.app.panel.value = 'privacy'; });
  await expect(page.getByText('Help improve the game')).toHaveCount(0);
});

test('neither a program nor the owner is counted', async ({ browser }) => {
  for (const who of ['program', 'owner'] as const) {
    const c = await browser.newContext(), page = await c.newPage(), sent: any[] = [];
    await page.route('**/api/pulse', (r) => { sent.push(r.request().postDataJSON()); return r.fulfill({ json: {} }); });
    if (who === 'owner') await pose(page);
    await visit(page, { settings: quick, ...(who === 'owner' && { uncounted: true }) });
    await start(page);
    await page.waitForTimeout(3500);
    await page.evaluate(() => { dispatchEvent(new Event('pagehide')); });
    await page.waitForTimeout(400);
    expect(sent).toEqual([]);
    expect(await page.evaluate(() => [localStorage['mastermine.seen'], localStorage['mastermine.new']])).toEqual([undefined, undefined]);
    if (who === 'owner') {
      // Switched in another tab, it holds for this one at once, also for what was about to be sent.
      const count = (on: boolean) => page.evaluate((on) => { if (on) localStorage.removeItem('mastermine.uncounted'); else localStorage['mastermine.uncounted'] = 'true'; }, on);
      const leave = () => page.evaluate(() => { dispatchEvent(new Event('pagehide')); });
      await count(true); await start(page, 'medium'); await count(false); await leave();
      // In one go, or a second of playing could fall in between.
      await page.evaluate(() => { localStorage.removeItem('mastermine.uncounted'); dispatchEvent(new Event('pagehide')); });
      await page.waitForTimeout(400);
      expect(sent).toEqual([]);
      await start(page, 'hard'); await leave();
      await expect.poll(() => sent.flatMap((s) => s.games).filter((g) => g.what === 'start')).toEqual([{ what: 'start', level: 'hard', tenth: 0 }]);
    }
    await c.close();
  }
});

const KEY = 'test-key-for-tests';
/** Each with an address of its own, so that one test's requests do not use up another's sixty a minute. Online, Cloudflare writes this header. */
const owner = (request: APIRequestContext) => {
  const ip = [10, ...randomBytes(3)].join('.');
  return (path: string, data: unknown = {}, headers: Record<string, string> = {}) => request.post('/api/admin/' + path, { headers: { origin: API, 'cf-connecting-ip': ip, ...headers }, data });
};

test('the owner signs in once, and nobody else does', async ({ playwright }) => {
  const request = await playwright.request.newContext({ baseURL: API }), ask = owner(request), key = { 'x-admin-key': KEY };
  const says = async (r: APIResponse) => [r.status(), (await r.json()).error];
  expect(await says(await ask('stats'))).toEqual([401, 'key']);
  expect(await says(await ask('stats', {}, { 'x-admin-key': 'guess' }))).toEqual([401, 'key']);
  for (const wrong of ['guess', '', KEY + ' ', 12, null, [KEY]]) expect(await says(await ask('open', { key: wrong }))).toEqual([401, 'key']);
  expect(await says(await ask('open', { key: KEY }, { origin: 'https://elsewhere.example' }))).toEqual([403, 'origin']);
  // The rate limit is for POST, so nothing else may tell a right key from a wrong one.
  for (const k of [KEY, 'guess']) expect((await request.get('/api/admin/stats', { headers: { 'x-admin-key': k } })).status()).toBe(405);

  const opened = await ask('open', { key: KEY }), set = opened.headers()['set-cookie']!;
  expect(await opened.json()).toEqual({ ok: true });
  expect(set).toMatch(/^admin=\d{13}\.[0-9a-f]{64}; Path=\/api\/admin; Max-Age=2592000; HttpOnly; SameSite=Strict$/);
  expect(set).not.toContain(KEY);
  const stats = await (await ask('stats', { days: 7 })).json();
  expect(stats).toMatchObject({ days: 7, today: new Date().toISOString().slice(0, 10) });
  expect(stats.first <= stats.today).toBe(true);
  expect(await says(await ask('stats', {}, { origin: 'https://elsewhere.example' }))).toEqual([403, 'origin']);
  for (const [asked, days] of [[0, 7], [-5, 1], [9999, 365], [2.7, 2], ['x', 7]]) expect((await (await ask('stats', { days: asked })).json()).days).toBe(days);
  expect((await ask('nothing')).status()).toBe(404);

  // A cookie of one's own making.
  const seal = (until: number, k: string) => `admin=${until}.${createHmac('sha256', k).update(String(until)).digest('hex')}`, soon = Date.now() + 60_000, good = seal(soon, KEY);
  const other = await playwright.request.newContext({ baseURL: API }), tries = owner(other);
  expect((await tries('stats', {}, { cookie: good })).status()).toBe(200);
  for (const cookie of [seal(Date.now() - 1000, KEY), seal(soon, 'the-key-before-this'), good.replace(String(soon), String(soon + 1)), good + '0', good.slice(0, -1), `admin=${soon}`, 'admin=', 'x' + good])
    expect(await says(await tries('stats', {}, { cookie }))).toEqual([401, 'key']);

  expect((await ask('shut')).headers()['set-cookie']).toMatch(/^admin=; Path=\/api\/admin; Max-Age=0;/);
  expect(await says(await ask('stats'))).toEqual([401, 'key']);
  expect((await ask('stats', {}, key)).status()).toBe(200);

  // Nobody gets to guess for long, and then even the right key has to wait.
  const guess = owner(other), all = await Promise.all(Array.from({ length: 70 }, () => guess('open', { key: 'guess' })));
  expect(new Set(all.map((x) => x.status()))).toEqual(new Set([401, 429]));
  expect(await says(await guess('open', { key: KEY }))).toEqual([429, 'slow']);
  await Promise.all([request.dispose(), other.dispose()]);
});

test('the owner takes a name off the board, then the time', async ({ page, request }) => {
  test.setTimeout(120_000);
  const name = 'Zed' + randomBytes(3).toString('hex'), ask = owner(request), key = { 'x-admin-key': KEY };
  await visit(page, { settings: { ...quick, nick: name } });
  await page.getByRole('button', { name: /Daily/ }).click();
  await page.getByRole('button', { name: 'Play', exact: true }).last().click();
  await expect.poll(() => page.evaluate(() => window.mastermine.app.run.value.ticket)).toMatch(/^[0-9a-f]{32}$/);
  // Faster than any other test, so that this one is among the fifty that are shown.
  await clear(page, 72);
  await expect(page.getByText(/^Place \d+ of \d+ today/)).toBeVisible();
  const day = await app<string>(page, 'today'), board = async (): Promise<OwnerBoard> => (await ask('board', { day }, key)).json();
  const before = await board(), mine = before.rows.find((x) => x.name === name)!;
  expect(before.day).toBe(day);
  expect(Object.keys(mine).sort()).toEqual(['id', 'ms', 'name', 'place']);
  const strike = async (data: object) => (await ask('strike', { day, id: mine.id, ...data }, key)).json();
  expect(await strike({ whole: false })).toEqual({ changed: 1 });
  expect(await strike({ whole: false })).toEqual({ changed: 0 });
  expect((await board()).rows.find((x) => x.id === mine.id)).toEqual({ ...mine, name: '' });
  expect(await strike({ whole: true })).toEqual({ changed: 1 });
  expect(await strike({ whole: true })).toEqual({ changed: 0 });
  const after = await board();
  expect([after.tried, after.cleared]).toEqual([before.tried, before.cleared - 1]);
  expect(after.rows.some((x) => x.id === mine.id)).toBe(false);

  for (const bad of [{ whole: 'yes' }, { id: '1', whole: true }, { id: 1.5, whole: true }]) expect(await strike(bad)).toEqual({ error: 'shape' });
  const at = (n: number) => new Date(Date.now() + n * 86_400_000).toISOString().slice(0, 10);
  for (const d of [at(2), at(-61), '2026-02-30', 'today', undefined]) {
    expect(await (await ask('board', { day: d }, key)).json()).toEqual({ error: 'day' });
    expect(await strike({ day: d, whole: true })).toEqual({ error: 'day' });
  }
  expect(await (await ask('board', { day: at(-58) }, key)).json()).toEqual({ day: at(-58), tried: 0, cleared: 0, rows: [] });
});
