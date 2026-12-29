import { randomBytes } from 'node:crypto';
import { expect, test, type APIRequestContext, type Page } from '@playwright/test';
import type { Count, OwnerBoard, Stats } from '../../src/admin/wire';
import { Game } from '../../src/core/game';
import { generate } from '../../src/core/generator';
import { daily } from '../../src/core/levels';
import type { Step } from '../../src/core/replay';
import { topology } from '../../src/core/topology';
import { BOARD_VERSION } from '../../src/core/version';

const API = 'http://localhost:4210', KEY = 'test-key-for-tests';
// Each test comes from an address of its own, so that together they do not use up one address's sixty calls a minute.
test.use({ extraHTTPHeaders: async ({}, use) => { await use({ 'cf-connecting-ip': [10, ...randomBytes(3)].join('.') }); } });

const later = (day: string, n: number) => new Date(Date.parse(day) + n * 86_400_000).toISOString().slice(0, 10);
const today = () => new Date().toISOString().slice(0, 10);

/** Everything the browser complains about, but not the refusals a test asks for. */
function complaints(page: Page) {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !m.text().startsWith('Failed to load resource')) errors.push(m.text()); });
  return errors;
}
async function enter(page: Page, key = KEY) {
  await page.goto('/admin');
  await page.getByLabel('Key').fill(key);
  await page.getByRole('button', { name: 'Open' }).click();
}
const inside = (page: Page) => expect(page.getByRole('button', { name: 'Lock' })).toBeVisible();
const sideways = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
/** The page with made-up numbers. */
async function pretend(page: Page, stats: (days: number) => Stats, board: Partial<OwnerBoard> = {}) {
  await page.route('**/api/admin/stats', (r) => r.fulfill({ json: stats((r.request().postDataJSON() as { days: number }).days) }));
  await page.route('**/api/admin/board', (r) => r.fulfill({ json: { day: (r.request().postDataJSON() as { day: string }).day, tried: 0, cleared: 0, rows: [], ...board } }));
}
const row = (day: string, what: string, level: string, detail: string, n: number): Count => ({ day, what, level, detail, n });
const figure = (page: Page, name: string) => page.locator('.figures > div', { hasText: name });

test('the key is typed once, and Lock ends it', async ({ page, context }) => {
  const errors = complaints(page);
  await page.goto('/admin');
  await expect(page).toHaveTitle('Mastermine: numbers');
  await expect(page.getByRole('img', { name: 'Visits today: not known' })).toBeVisible();
  await enter(page, 'not-the-key-at-all');
  await expect(page.getByRole('alert')).toHaveText('Wrong key.');
  await expect(page.getByLabel('Key')).toBeFocused();
  await page.keyboard.type(KEY);
  await page.keyboard.press('Enter');
  await inside(page);

  // The key is nowhere the page or its scripts could give it away again.
  expect(await page.evaluate((key) => [document.cookie, JSON.stringify({ ...localStorage, ...sessionStorage }), document.documentElement.outerHTML].join().includes(key), KEY)).toBe(false);
  expect(await page.evaluate(() => document.cookie)).toBe('');
  expect((await context.cookies(API + '/api/admin')).find((c) => c.name === 'admin')).toMatchObject({ httpOnly: true, sameSite: 'Strict' });

  await page.reload();
  await inside(page);
  await expect(page.getByLabel('Key')).toHaveCount(0);
  await page.getByRole('button', { name: 'Lock' }).click();
  await expect(page.getByLabel('Key')).toBeVisible();
  await page.reload();
  await expect(page.getByLabel('Key')).toBeVisible();
  expect(errors).toEqual([]);
});

test('a sign-in that ran out leads back to the key', async ({ page, context }) => {
  await enter(page);
  // Everything has arrived, so the next call is the one that finds out.
  await expect(page.getByText(/\d tried, /)).toBeVisible();
  await context.clearCookies();
  await page.getByRole('radio', { name: '28 days' }).click();
  await expect(page.getByLabel('Key')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Leaderboard' })).toHaveCount(0);
});

test('what is counted is what is shown', async ({ page, request }) => {
  const errors = complaints(page);
  await enter(page);
  const counter = page.getByRole('img', { name: /^Games today: \d/ }), games = async () => Number((await counter.getAttribute('aria-label'))!.replace(/\D/g, ''));
  await expect(counter).toBeVisible();
  const before = await games();
  const sent = await request.post('/api/pulse', { headers: { origin: API }, data: {
    games: [{ what: 'start', level: 'hard', tenth: 0 }, { what: 'start', level: 'race', tenth: 0 }, { what: 'lost', level: 'hard', tenth: 8 }],
    visit: { back: false, touch: true, from: 'news.ycombinator.com' }, first: 'hard',
  } });
  expect(sent.ok()).toBe(true);
  await page.getByRole('button', { name: 'Load again' }).click();
  // Other tests may be counted at the same time, so at least these two.
  await expect.poll(games).toBeGreaterThanOrEqual(before + 2);
  await expect(page.getByRole('heading', { name: 'Visits per day' })).toBeVisible();
  await expect(page.locator('section', { hasText: 'Where visits come from' })).toContainText('news.ycombinator.com');
  await expect(page.getByRole('table', { name: 'How games end' }).getByRole('row', { name: /^Hard/ })).toBeVisible();
  await page.getByRole('combobox', { name: 'Game' }).selectOption({ label: 'Hard' });
  await expect(page.getByRole('img', { name: /^80 to 90% cleared: [1-9][\d,]* lost/ })).toBeVisible();

  // One day has no days to compare. The choice is remembered.
  await page.getByRole('radio', { name: '7 days' }).focus();
  await page.keyboard.press('ArrowLeft');
  await expect(page.getByRole('radio', { name: 'Today' })).toBeChecked();
  await expect(page.getByRole('heading', { name: 'Visits per day' })).toHaveCount(0);
  await page.reload();
  await expect(page.getByRole('radio', { name: 'Today' })).toBeChecked();
  expect(errors).toEqual([]);
});

test('the first day says it is too early, not zero', async ({ page }) => {
  // The site's own first day, so the day from which new players are counted is still to come.
  const day = '2026-12-27';
  await page.clock.setFixedTime(new Date(day + 'T12:00:00'));
  await pretend(page, (days) => ({ today: day, first: day, days, rows: [
    row(day, 'visit', '-', 'new', 22), row(day, 'start', 'easy', '-', 49), row(day, 'won', 'easy', '-', 24), row(day, 'lost', 'easy', '8', 27), row(day, 'broke', '-', 'graphics', 2),
  ] }), { tried: 2 });
  await page.goto('/admin');
  await expect(figure(page, 'New visitors who play')).toContainText('Too early');
  await expect(figure(page, 'New visitors who play')).toContainText('Counted from 28 December');
  await expect(figure(page, 'Returning visits')).toContainText('Too early');
  await expect(figure(page, 'Returning visits')).toContainText('Needs a second day');
  await expect(figure(page, 'Games won')).toContainText('47%');
  await expect(figure(page, 'Games won')).toContainText('24 of 51');
  await expect(figure(page, 'Could not run')).toContainText('2 without 3D graphics');
  await expect(page.getByText('Most stop with 80 to 90% cleared.')).toBeVisible();
  await expect(page.getByRole('img', { name: 'Visits today: 22' })).toBeVisible();
  await expect(page.getByText('Counting began on 27 December.')).toBeVisible();
  await expect(page.getByText('2 tried, 0 cleared')).toBeVisible();
  await expect(page.getByText('Nobody has cleared it.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Day before' })).toBeDisabled();
  // Not zero: nobody was counting.
  await expect(page.getByRole('img', { name: 'Sat 26 December: Not counted yet' })).toBeAttached();
});

test('a year of numbers fits any screen', async ({ page }) => {
  const errors = complaints(page), day = '2027-12-26';
  const all = Array.from({ length: 730 }, (_, k) => later(day, k - 729)).flatMap((d, k) => [
    row(d, 'visit', '-', 'new', 300 + (k % 7) * 40), row(d, 'visit', '-', 'back', 120 + (k % 5) * 20), row(d, 'device', '-', 'touch', 300), row(d, 'device', '-', 'desk', 200),
    ...Array.from({ length: 14 }, (_, s) => row(d, 'from', '-', s ? `a-long-name-for-a-site-number-${s}.of-some-community.example.co.uk` : 'direct', 60 - s * 4)),
    ...['tutorial', 'easy', 'medium', 'hard', 'custom', 'mission', 'daily', 'challenge', 'race'].flatMap((l) => [row(d, 'start', l, '-', 400), row(d, 'won', l, '-', 180), row(d, 'lost', l, String(k % 10), 150), row(d, 'left', l, '9', 60), row(d, 'first', l, '-', 9), row(d, 'time', l, '-', 40_000)]),
  ]);
  const names = ['MMMMMMMMMMMMMMMM', '', 'Wilhelmina Ox-Z'];
  await pretend(page, (days) => ({ today: day, first: '2026-12-27', days, rows: all.filter((r) => r.day > later(day, -2 * days) && r.day >= '2026-12-27') }), {
    tried: 900, cleared: 50, rows: Array.from({ length: 50 }, (_, k) => ({ id: k + 1, place: k + 1, name: names[k % 3]!, ms: 3_600_000 + k * 1000 })),
  });
  await page.goto('/admin');
  await page.getByRole('radio', { name: '1 year' }).click();
  await expect(page.getByRole('heading', { name: 'Visits per week' })).toBeVisible();
  // 365 days are 52 weeks and a day, so the first column is a part of one.
  await expect(page.getByRole('img', { name: /^Week of/ })).toHaveCount(53);
  await expect(page.getByRole('list').filter({ hasText: 'Direct' }).getByRole('listitem')).toHaveCount(11);
  await page.getByRole('button', { name: 'Show all 50' }).click();
  await expect(page.getByRole('button', { name: /^Remove time/ })).toHaveCount(50);
  for (const width of [320, 390, 760, 1280]) {
    await page.setViewportSize({ width, height: 800 });
    await expect.poll(() => sideways(page), { message: `at ${width}` }).toBe(0);
    // Ticks never touch each other, and each column can be told from the next.
    const { ticks, thin } = await page.evaluate(() => {
      const chart = document.querySelector('.chart')!, boxes = [...chart.querySelectorAll('.ticks span')].map((e) => e.getBoundingClientRect()).sort((a, b) => a.left - b.left);
      return { ticks: boxes.every((b, k) => !k || b.left > boxes[k - 1]!.right + 3), thin: Math.min(...[...chart.querySelectorAll('.col i')].map((e) => e.getBoundingClientRect().width)) };
    });
    expect(ticks, `ticks at ${width}`).toBe(true);
    expect(thin).toBeGreaterThanOrEqual(2);
  }
  expect(errors).toEqual([]);
});

test('a day opens its numbers by pointing, tapping and with the keyboard', async ({ page, isMobile }) => {
  const day = '2027-03-10';
  await pretend(page, (days) => ({ today: day, first: '2027-02-01', days, rows: [row(day, 'visit', '-', 'new', 5), row(later(day, -1), 'visit', '-', 'new', 11), row(later(day, -1), 'visit', '-', 'back', 4)] }));
  await page.goto('/admin');
  const tip = page.locator('.tip'), eve = page.getByRole('img', { name: 'Tue 9 March: 15 visits, 11 new, 4 returning' });
  await expect(eve).toBeVisible();
  if (isMobile) await eve.tap(); else await eve.hover();
  await expect(tip).toHaveText('Tue 9 March15 visits11 new4 returning');
  if (isMobile) await page.getByRole('heading', { name: 'Visits per day' }).tap(); else await page.mouse.move(2, 2);
  await expect(tip).toHaveCount(0);
  await page.getByRole('img', { name: /^Today so far: 5 visits, 5 new/ }).focus();
  await expect(tip).toContainText('Today so far');
  await page.keyboard.press('ArrowLeft');
  await expect(eve).toBeFocused();
  await expect(tip).toContainText('Tue 9 March');
  await page.keyboard.press('Escape');
  await expect(tip).toHaveCount(0);
});

test('when loading fails the old numbers stay and say how old they are', async ({ page }) => {
  await page.goto('/admin');
  await page.route('**/api/admin/open', (r) => r.fulfill({ status: 429, json: { error: 'slow' } }));
  await enter(page);
  await expect(page.getByRole('alert')).toHaveText('Too many tries. Wait a minute.');
  await page.unroute('**/api/admin/open');
  await enter(page);
  await inside(page);
  const visits = await figure(page, 'Visits').first().textContent();
  await page.route('**/api/admin/*', (r) => r.abort());
  await page.getByRole('button', { name: 'Load again' }).click();
  await expect(page.getByText(/^No connection\. Still showing 7 days, loaded at \d/)).toBeVisible();
  expect(await figure(page, 'Visits').first().textContent()).toBe(visits);
  await page.reload();
  await expect(page.getByRole('alert')).toContainText('No connection.');
  await page.unroute('**/api/admin/*');
  await page.getByRole('button', { name: 'Try again' }).click();
  await inside(page);
});

/** Clears today's board through the server alone, as fast as it believes. */
async function clearDaily(request: APIRequestContext, name: string) {
  const day = today(), { spec, start } = daily(day), topo = topology(spec.shape, spec.dims), { mines } = generate(topo, spec, start), g = new Game(spec), steps: Step[] = [];
  g.place(mines, true);
  for (const c of [start, ...topo.cells]) if (g.status !== 'won' && !mines.includes(c) && g.open(c).length) steps.push([steps.length * 72, 0, c]);
  // The first move takes no time, so on a small block the others alone would be just too quick.
  steps.at(-1)![0] += 72;
  const headers = { origin: API, 'x-player': randomBytes(16).toString('hex') }, post = (what: string, data: object) => request.post('/api/daily/' + what, { headers, data: { day, version: BOARD_VERSION, ...data } });
  const { ticket } = (await (await post('start', { name })).json()) as { ticket: string };
  // It allows four seconds for the connection.
  await new Promise((r) => setTimeout(r, Math.max(0, steps.at(-1)![0] - 3500)));
  expect((await post('finish', { ticket, steps })).ok()).toBe(true);
}

test('a name comes off the leaderboard, but not by accident', async ({ page, request }) => {
  test.setTimeout(120_000);
  const errors = complaints(page), name = 'Oz' + randomBytes(3).toString('hex');
  await clearDaily(request, name);
  const rows = async () => ((await (await request.post('/api/admin/board', { headers: { origin: API, 'x-admin-key': KEY }, data: { day: today() } })).json()) as OwnerBoard).rows;
  const { id } = (await rows()).find((r) => r.name === name)!;
  await enter(page);
  await inside(page);
  const more = page.getByRole('button', { name: /^Show all/ }), mine = page.locator('.ranks li', { hasText: name });
  await expect(page.locator('.ranks li').first()).toBeVisible();
  if (await more.count()) await more.click();
  await mine.getByRole('button', { name: /^Remove name/ }).click();
  await expect(mine.getByRole('button', { name: 'No' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(mine.getByRole('button', { name: /^Remove name/ })).toBeFocused();
  await expect(mine).toContainText(name);

  await page.keyboard.press('Enter');
  await expect(mine).toContainText('Remove name?');
  // Quicker than this counts as a double tap.
  await page.waitForTimeout(600);
  await mine.getByRole('button', { name: 'Yes' }).click();
  await expect(page.getByText('Name removed.')).toBeFocused();
  await expect(mine).toHaveCount(0);
  const nameless = page.locator(`.ranks li[data-id="${id}"]`);
  await expect(nameless).toContainText('No name');
  await expect(nameless.getByRole('button', { name: /^Remove name/ })).toHaveCount(0);

  await nameless.getByRole('button', { name: /^Remove time/ }).click();
  await page.waitForTimeout(600);
  await nameless.getByRole('button', { name: 'Yes' }).click();
  await expect(page.getByText('Time removed.')).toBeVisible();
  // Other tests use the same board, so not by counting rows.
  expect((await rows()).some((r) => r.id === id)).toBe(false);
  expect(errors).toEqual([]);
});

test('the leaderboard goes back day by day', async ({ page }) => {
  const day = '2027-03-10', asked: string[] = [];
  await pretend(page, (days) => ({ today: day, first: '2027-03-08', days, rows: [] }));
  await page.clock.setFixedTime(new Date(day + 'T09:00:00Z'));
  await page.route('**/api/admin/board', (r) => { const { day } = r.request().postDataJSON() as { day: string }; asked.push(day); return r.fulfill({ json: { day, tried: 3, cleared: 1, rows: [{ id: 1, place: 1, name: 'On ' + day, ms: 154_390 }] } }); });
  await page.goto('/admin');
  await expect(page.locator('.ranks')).toContainText('2:34.3');
  await page.getByRole('button', { name: 'Day before' }).click();
  await expect(page.locator('.ranks')).toContainText('On 2027-03-09');
  await page.getByRole('button', { name: 'Day before' }).click();
  await expect(page.getByText('Mon 8 March')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Day before' })).toBeDisabled();
  await expect(page.getByText('3 tried, 1 cleared')).toBeVisible();
  expect(asked).toEqual(['2027-03-10', '2027-03-09', '2027-03-08']);
});

test('this browser can be left out of the counts', async ({ page }) => {
  await enter(page);
  const kept = () => page.evaluate(() => localStorage.getItem('mastermine.uncounted'));
  await expect(page.getByText('This browser is counted')).toBeVisible();
  await page.getByRole('button', { name: 'Stop counting it' }).click();
  await expect(page.getByText('This browser is not counted')).toBeVisible();
  expect(await kept()).toBe('true');
  await page.reload();
  await page.getByRole('button', { name: 'Count it again' }).click();
  await expect(page.getByText('This browser is counted')).toBeVisible();
  expect(await kept()).toBeNull();
  await expect(page.getByText(/^A day here starts at .+ your time\.$/)).toBeVisible();
});

test.describe('in New York, in the evening', () => {
  test.use({ timezoneId: 'America/New_York' });
  test('the board of today is the one being played there', async ({ page, isMobile }) => {
    // Already the 29th for the server, and since the morning in New Zealand.
    await page.clock.setFixedTime(new Date('2026-12-28T20:00:00-05:00'));
    await pretend(page, (days) => ({ today: '2026-12-29', first: '2026-12-27', days, rows: [] }));
    const asked: string[] = [];
    page.on('request', (r) => { if (r.url().endsWith('/board')) asked.push((r.postDataJSON() as { day: string }).day); });
    await page.goto('/admin');
    await expect(page.locator('.stepper')).toContainText('Today');
    await expect.poll(() => asked).toEqual(['2026-12-28']);
    const after = page.getByRole('button', { name: 'Day after' });
    await after.click();
    await expect(page.getByText('Tue 29 December')).toBeVisible();
    await expect(page.getByText('Already begun further east.')).toBeVisible();
    await expect(after).toBeDisabled();
    // The key that just went dead keeps the focus. Safari on a phone never gives it to a key.
    if (!isMobile) await expect(after).toBeFocused();
  });
});

test('a removal needs two separate decisions, and says so when it fails', async ({ page }) => {
  let struck = 0;
  await pretend(page, (days) => ({ today: today(), first: today(), days, rows: [] }), { tried: 1, cleared: 1, rows: [{ id: 7, place: 1, name: 'Ana', ms: 60_000 }] });
  await page.route('**/api/admin/strike', (r) => { struck++; return r.fulfill({ status: 500, json: { error: 'server' } }); });
  await page.goto('/admin');
  await page.getByRole('button', { name: /^Remove time/ }).click();
  await page.evaluate(() => (document.querySelector('.acts .red') as HTMLElement).click());
  await page.waitForTimeout(700);
  expect(struck).toBe(0);
  await page.getByRole('button', { name: 'Yes' }).click();
  await expect(page.getByRole('alert')).toHaveText('Not removed. Something went wrong on the server.');
  expect(struck).toBe(1);
  await page.getByRole('button', { name: 'Cancel' }).click();
  await expect(page.locator('.ranks')).toContainText('Ana');
  await expect(page.getByRole('button', { name: /^Remove time/ })).toBeFocused();
});

test('numbers never stand under the wrong period or the wrong date', async ({ page }) => {
  const day = '2027-01-05';
  await pretend(page, (days) => ({ today: day, first: '2026-12-27', days, rows: Array.from({ length: 7 }, (_, k) => row(later(day, -k), 'visit', '-', 'new', 100)) }));
  await page.goto('/admin');
  // Counting began before this week did, so "since 27 December" would be untrue.
  await expect(figure(page, 'Visits').first()).toContainText('700');
  await expect(figure(page, 'Visits').first()).toContainText('Nothing earlier to compare with yet');
  await page.route('**/api/admin/stats', (r) => r.abort());
  await page.getByRole('radio', { name: '1 year' }).click();
  await expect(page.getByText(/^No connection\. Still showing 7 days, loaded at \d/)).toBeVisible();
  await expect(page.getByRole('radio', { name: '7 days' })).toBeChecked();
});

test('the page goes out with stricter rules than the game, under one address only', async ({ request }) => {
  const r = await request.get('/admin'), h = r.headers();
  expect(r.ok()).toBe(true);
  expect(h['cache-control']).toContain('no-store');
  expect(h['x-robots-tag']).toBe('noindex');
  expect(h['content-security-policy']).toContain("default-src 'none'");
  expect(h['content-security-policy']).not.toContain('unsafe');
  expect((await request.get('/admin.html', { maxRedirects: 0 })).status()).toBeGreaterThanOrEqual(300);
  expect(await (await request.get('/sw.js')).text()).not.toContain('desk/');
});

test('nothing sticks out at 320 pixels', async ({ page }) => {
  const errors = complaints(page);
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto('/admin');
  await expect(page.getByLabel('Key')).toBeVisible();
  expect(await sideways(page)).toBe(0);
  await enter(page);
  await inside(page);
  for (const name of ['Today', '7 days', '28 days', '90 days', '1 year']) {
    await page.getByRole('radio', { name }).click();
    await expect(page.getByText(/^Loaded at/)).toBeVisible();
    expect(await sideways(page), name).toBe(0);
  }
  expect(errors).toEqual([]);
});
