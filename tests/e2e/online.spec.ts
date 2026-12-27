import { expect, test, type Browser, type Page } from '@playwright/test';
import { app, game, visit } from './helpers';

const API = 'http://localhost:4210';
/** Open every safe cube that is left, one move at a time, at a pace a person could manage. */
const clear = (page: Page, pause = 0, upTo = 1) => page.evaluate(async ([pause, upTo]) => {
  const s = window.determine.session, g = s.game;
  for (const c of g.topo.cells) {
    if (g.over || g.progress >= upTo!) break;
    if (g.mines[c] || g.state[c]) continue;
    s.primary(c);
    if (pause) await new Promise((r) => setTimeout(r, pause));
  }
}, [pause, upTo]);
const start = async (page: Page, level = 'easy', shape = 'block', mode = 'classic') => {
  await page.evaluate(([l, s, m]) => { const { session } = window.determine; session.free(l, s, m); session.primary(session.game.topo.cells[3]); }, [level, shape, mode]);
  await expect.poll(() => app(page, 'status')).toBe('playing');
};
const blowUp = (page: Page) => page.evaluate(() => { const s = window.determine.session, g = s.game; s.primary(g.topo.cells.find((c: number) => g.mines[c] && !g.state[c])); });
const mines = (page: Page) => page.evaluate(() => window.determine.session.game.topo.cells.filter((c: number) => window.determine.session.game.mines[c]).join());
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
  expect(await b.page.evaluate(() => window.determine.app.own.value.entries.challenge.best)).toBeNull();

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
  const own = await page.evaluate(() => window.determine.app.own.value.entries['easy block classic']);
  expect(own).toMatchObject({ played: 5, won: 5 });
  expect(own.pace).toHaveLength(20);
  expect(own.best).toBeLessThan(130);
  await page.getByText('New in Settings: Crate').getByRole('button', { name: 'Use it' }).click();
  await expect.poll(() => app(page, 'cubeId')).toBe('crate');
  await page.evaluate(() => { window.determine.app.panel.value = 'settings'; });
  await expect(page.getByRole('radio', { name: 'Crate' })).toBeChecked();
  await expect(page.getByRole('radio', { name: /Steel/ })).toBeDisabled();
  await expect(page.getByRole('radio', { name: /Paper.*Clear 8 missions/ })).toBeDisabled();
  // Asking for something that was never earned gets the default.
  await page.evaluate(() => window.determine.app.set('theme', 'radar'));
  expect(await app(page, 'themeId')).not.toBe('radar');
  expect(errors).toEqual([]);
});

test('the daily ranks one honest try', async ({ page }) => {
  await visit(page, { settings: quick });
  await page.getByRole('button', { name: /Daily/ }).click();
  await page.getByRole('button', { name: 'Play', exact: true }).last().click();
  await expect.poll(() => page.evaluate(() => window.determine.app.run.value.ticket)).toMatch(/^[0-9a-f]{32}$/);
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
  const loud = await page.evaluate(() => window.determine.app.settings.value.volume);
  await box.click(); await page.keyboard.type('mnfh');
  expect(await page.evaluate(() => window.determine.app.settings.value.volume)).toBe(loud);
  await expect(box).toHaveValue('mnfh');
  await box.fill('Hitler'); await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByText('Please pick another name.')).toBeVisible();
  await box.fill('  Mia  <3 '); await page.getByRole('button', { name: 'Save' }).click();
  await expect(mine).toContainText('Mia 3');
  await page.getByRole('radio', { name: 'Yesterday' }).click();
  // That board belongs to another day, whoever is on it.
  await expect(page.getByText('Nobody has cleared it yet.').or(page.locator('.ranks'))).toBeVisible();
  await expect(mine).toHaveCount(0);
  await page.getByRole('radio', { name: 'Today' }).click();
  await page.getByRole('button', { name: 'Play again' }).click();
  await expect.poll(() => app(page, 'status')).toBe('playing');
  await clear(page);
  await expect(page.getByText('Your first try has been used, so this one is just for you.')).toBeVisible();
});

test('the daily refuses made-up results', async ({ page, request }) => {
  await visit(page, { settings: quick });
  // A correct solution, taken from a game played out of the server's sight.
  const { day, steps, chorded } = await page.evaluate(async () => {
    const { session: s, app } = window.determine;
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
  await page.evaluate(() => { window.determine.app.panel.value = 'race'; });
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
  const before = await b.page.evaluate(() => window.determine.session.game.progress);
  await blowUp(b.page);
  await expect(b.page.getByText('Mine. Ten seconds.')).toBeVisible();
  const cell = await b.page.evaluate(() => { const s = window.determine.session, g = s.game, c = g.topo.cells.find((x: number) => !g.mines[x] && !g.state[x]); s.primary(c); return c; });
  expect(await b.page.evaluate((c) => window.determine.session.game.state[c], cell)).toBe(0);

  // Ana's bar moves on Bo's screen.
  await clear(a.page, 30, 0.7);
  await expect.poll(() => b.page.evaluate(() => window.determine.race.room.value.players[0].progress)).toBeGreaterThan(0.6);
  await expect(b.page.getByText('Mine. Ten seconds.')).toHaveCount(0, { timeout: 12_000 });
  expect(await b.page.evaluate(() => window.determine.session.game.progress)).toBe(before);

  // The line drops and Bo plays on. The moves made meanwhile arrive once it is back.
  cut();
  await expect(b.page.getByText('Connection lost. Trying again...')).toBeVisible();
  await clear(b.page, 0, 0.6);
  await expect(b.page.getByText('Connection lost. Trying again...')).toHaveCount(0);
  const p = await b.page.evaluate(() => window.determine.session.game.progress);
  await expect.poll(() => a.page.evaluate(() => window.determine.race.room.value.players[1].progress)).toBeCloseTo(p, 5);

  // A reload walks straight back in, with everything done so far.
  await a.page.goto(a.page.url().replace('?test', '?test=2'));
  await expect.poll(() => a.page.evaluate(() => window.determine.session.game.progress), { timeout: 9000 }).toBeGreaterThan(0.6);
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

test('a passkey carries progress to a second device, and forgetting reaches both', async ({ browser }) => {
  const authenticator = async (page: Page) => {
    const cdp = await page.context().newCDPSession(page);
    await cdp.send('WebAuthn.enable');
    const { authenticatorId } = await cdp.send('WebAuthn.addVirtualAuthenticator', { options: { protocol: 'ctap2', transport: 'internal', hasResidentKey: true, hasUserVerification: true, isUserVerified: true, automaticPresenceSimulation: true } });
    return { cdp, authenticatorId };
  };
  const e = (n: number, best: number) => ({ 'easy block classic': { played: n, won: n, best, streak: 1, bestStreak: 1 } });
  // From Settings, which a new device has before it has any stats.
  const stats = async (p: Page) => { await p.evaluate(() => { window.determine.app.panel.value = 'settings'; }); await p.getByRole('button', { name: 'Keep your progress' }).click(); };
  const a = await fresh(browser, { settings: { ...quick, nick: 'Ana' }, log: { entries: e(3, 50), stars: { 1: 3 } } });
  const keyA = await authenticator(a.page);
  await stats(a.page);
  await a.page.getByRole('button', { name: 'Create a passkey' }).click();
  await expect(a.page.getByText(/^Signed in\. Your progress/)).toBeVisible();
  await expect(a.page.getByText(/Last synced/)).toBeVisible();

  const b = await fresh(browser, { settings: quick, log: { entries: e(4, 40), stars: { 2: 1 } } });
  const keyB = await authenticator(b.page);
  const { credentials } = await keyA.cdp.send('WebAuthn.getCredentials', { authenticatorId: keyA.authenticatorId });
  await keyB.cdp.send('WebAuthn.addCredential', { authenticatorId: keyB.authenticatorId, credential: credentials[0]! });
  await stats(b.page);
  await b.page.getByRole('button', { name: 'I have one' }).click();
  await expect.poll(() => b.page.evaluate(() => window.determine.app.log.value.entries['easy block classic'])).toMatchObject({ played: 7, best: 40 });
  expect(await b.page.evaluate(() => window.determine.app.settings.value.nick)).toBe('Ana');
  // Each device still holds only its own.
  expect(await b.page.evaluate(() => window.determine.app.own.value.entries['easy block classic'].played)).toBe(4);

  await a.page.reload();
  await expect.poll(() => a.page.evaluate(() => window.determine.app.log.value.entries['easy block classic'].played)).toBe(7);
  expect(await a.page.evaluate(() => Object.keys(window.determine.app.log.value.stars).length)).toBe(2);

  // Erased on one, erased on both, even though the other still had its own copy.
  await b.page.evaluate(() => { window.determine.app.panel.value = 'stats'; });
  await b.page.getByRole('button', { name: 'Erase stats' }).click();
  await b.page.getByRole('button', { name: 'Tap again to erase everything' }).click();
  await expect(b.page.getByText('Nothing yet.')).toBeVisible();
  await a.page.reload();
  await expect.poll(() => a.page.evaluate(() => Object.keys(window.determine.app.log.value.entries).length)).toBe(0);

  await stats(a.page);
  await a.page.getByRole('button', { name: 'Delete my account' }).click();
  await a.page.getByRole('button', { name: 'Tap again to delete it' }).click();
  await expect(a.page.getByRole('button', { name: 'Create a passkey' })).toBeVisible();
  expect((await b.page.request.get('/api/me')).status()).toBe(401);
  // The other device finds out by itself.
  await b.page.reload();
  await stats(b.page);
  await expect(b.page.getByRole('button', { name: 'Create a passkey' })).toBeVisible();
});

test('counts say what was played, never by whom, and stop when told to', async ({ page, request }) => {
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
  await hide(false);
  await page.evaluate(() => window.determine.app.set('share', false));
  const n = sent.length;
  await start(page);
  await hide(true);
  await page.waitForTimeout(400);
  expect(sent.length).toBe(n);

  // The owner's page.
  const bad = await request.post('/api/admin/stats', { headers: { origin: API, 'x-admin-key': 'guess' }, data: {} });
  expect(bad.status()).toBe(401);
  await page.goto('/admin');
  await page.getByLabel('Admin key').fill('test-key-for-tests');
  await page.getByRole('button', { name: 'Show' }).click();
  await expect(page.getByRole('heading', { name: 'Where players leave' })).toBeVisible();
  await expect(page.locator('table')).toContainText('medium');
});

test('do not track means not counted', async ({ browser }) => {
  const c = await browser.newContext(), page = await c.newPage();
  let sent = 0;
  await page.route('**/api/pulse', (r) => { sent++; return r.fulfill({ json: {} }); });
  await page.addInitScript(() => Object.defineProperty(navigator, 'doNotTrack', { value: '1' }));
  await visit(page, { settings: quick });
  await start(page);
  await page.evaluate(() => { dispatchEvent(new Event('pagehide')); });
  await page.waitForTimeout(3500);
  expect(sent).toBe(0);
  await page.evaluate(() => { window.determine.app.panel.value = 'privacy'; });
  await expect(page.getByText('Help improve the game')).toHaveCount(0);
});
