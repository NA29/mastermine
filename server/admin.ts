import { cleanName } from '../src/core/challenge';
import { Refuse, body, json, random, sha256, type Env } from './http';
import { tally } from './tally';

async function allowed(req: Request, env: Env) {
  const given = req.headers.get('x-admin-key') ?? '';
  if (!env.ADMIN_KEY || env.ADMIN_KEY.length < 12) throw new Refuse(503, 'nokey');
  // Hashes are equally long, so comparing them says nothing about the key.
  const [a, b] = await Promise.all([sha256(given), sha256(env.ADMIN_KEY)]);
  if (!crypto.subtle.timingSafeEqual(a, b)) throw new Refuse(401, 'key');
}

export async function admin(req: Request, env: Env, what: string): Promise<Response> {
  await allowed(req, env);
  if (what === 'stats' && req.method === 'POST') {
    const days = Math.min(365, Math.max(1, Number((await body(req)).days) || 28));
    const from = new Date(Date.now() - (days - 1) * 86_400_000).toISOString().slice(0, 10);
    return json({ from, days, rows: await tally(env).since(from) });
  }
  if (what === 'strike' && req.method === 'POST') {
    const b = await body(req), name = cleanName(b.name);
    if (!name || !/^\d{4}-\d{2}-\d{2}$/.test(String(b.day))) throw new Refuse(400, 'shape');
    return json({ changed: await env.DAILY.getByName(String(b.day)).strike(name, !!b.whole) });
  }
  throw new Refuse(404, 'nothing');
}

export function page() {
  const nonce = random();
  return new Response(HTML.replaceAll('NONCE', nonce), {
    headers: {
      'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store, no-transform', 'referrer-policy': 'no-referrer', 'x-robots-tag': 'noindex',
      'content-security-policy': `default-src 'none'; script-src 'nonce-${nonce}'; style-src 'nonce-${nonce}'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'`,
    },
  });
}

const HTML = /* html */ `<!doctype html>
<html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Mastermine: numbers</title>
<style nonce="NONCE">
:root { color-scheme: light dark; --page: #f3f4f5; --surface: #fff; --ink: #191919; --soft: #666; --grid: #e3e5e7; --won: #257de0; --lost: #f47230; --left: #00b894; }
@media (prefers-color-scheme: dark) { :root { --page: #101112; --surface: #191919; --ink: #efefef; --soft: #9c9c9c; --grid: #2e3032; --won: #338ced; --lost: #e76624; --left: #00a888; } }
* { box-sizing: border-box; margin: 0; }
body { font: 15px/1.45 system-ui, sans-serif; background: var(--page); color: var(--ink); padding: 24px; }
main { max-width: 1040px; margin: auto; display: grid; gap: 16px; grid-template-columns: repeat(12, 1fr); }
main > * { grid-column: span 12; min-width: 0; }
header { display: flex; flex-wrap: wrap; gap: 12px; align-items: center; justify-content: space-between; }
h1 { font-size: 22px; } h2 { font-size: 16px; } h2 + p { color: var(--soft); margin-bottom: 12px; }
section { background: var(--surface); padding: 18px 20px; }
input, select, button { font: inherit; color: inherit; background: var(--surface); border: 1px solid var(--soft); padding: 8px 12px; min-height: 40px; }
button { cursor: pointer; font-weight: 600; }
p + select { margin-bottom: 12px; }
form { display: flex; flex-wrap: wrap; gap: 8px; }
dl { display: grid; grid-template-columns: repeat(auto-fit, minmax(130px, 1fr)); gap: 16px; } dt { color: var(--soft); } dd { font-size: 30px; font-weight: 650; line-height: 1.15; }
table { width: 100%; border-collapse: collapse; } th, td { text-align: left; padding: 6px 10px 6px 0; font-weight: 400; vertical-align: middle; } td.n { text-align: right; font-variant-numeric: tabular-nums; } thead th { color: var(--soft); border-bottom: 1px solid var(--grid); } thead th.n { text-align: right; }
.stack { display: flex; gap: 2px; height: 18px; min-width: 140px; } .stack i, .row i { display: block; height: 100%; }
.stack i:last-child, .row i { border-radius: 0 4px 4px 0; }
.won { background: var(--won); } .lost { background: var(--lost); } .left { background: var(--left); }
.legend { display: flex; gap: 16px; margin-bottom: 8px; } .legend i { display: inline-block; width: 10px; height: 10px; margin-right: 6px; }
svg { display: block; width: 100%; height: auto; overflow: visible; } svg text { fill: var(--soft); font-size: 12px; } svg .cap { fill: var(--ink); } svg line { stroke: var(--grid); }
svg .bar { fill: var(--won); } svg .bar.b { fill: var(--left); } svg g:hover .bar, svg g:focus .bar { opacity: .75; } svg g { outline: none; }
.half { grid-column: span 6; } @media (max-width: 760px) { .half { grid-column: span 12; } body { padding: 12px; } section { padding: 16px 14px; } .stack { min-width: 48px; } th, td { padding-right: 6px; } }
.rows { display: grid; grid-template-columns: fit-content(190px) 1fr auto; column-gap: 12px; } .row span { overflow: hidden; text-overflow: ellipsis; }
.row { display: grid; grid-column: 1 / -1; grid-template-columns: subgrid; white-space: nowrap; align-items: center; height: 28px; } .row div { height: 16px; } .row span:last-child { text-align: right; font-variant-numeric: tabular-nums; }
#tip { position: fixed; pointer-events: none; background: var(--ink); color: var(--surface); padding: 5px 9px; font-size: 13px; display: none; z-index: 2; }
.empty { color: var(--soft); }
</style>
<main id="main"><header><h1>Mastermine: numbers</h1><form id="open"><input id="key" type="password" autocomplete="current-password" aria-label="Admin key" placeholder="Admin key" required><select id="days" aria-label="Period"><option value="7">7 days</option><option value="28" selected>28 days</option><option value="90">90 days</option><option value="365">A year</option></select><button>Show</button></form></header><p id="note" role="status"></p></main><div id="tip"></div>
<script nonce="NONCE">
const $ = (id) => document.getElementById(id), LEVELS = ['tutorial', 'easy', 'medium', 'hard', 'custom', 'mission', 'daily', 'challenge', 'race'];
const FROM = { direct: 'Direct', friend: 'Game link', other: 'Other' };
const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
const svg = (tag, attrs, ...kids) => { const e = document.createElementNS('http://www.w3.org/2000/svg', tag); for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v); e.append(...kids); return e; };
const num = (n) => n.toLocaleString('en');
const post = async (path, body) => { const r = await fetch('/api/admin/' + path, { method: 'POST', headers: { 'content-type': 'application/json', 'x-admin-key': $('key').value }, body: JSON.stringify(body) }); const v = await r.json(); if (!r.ok) throw new Error({ key: 'Wrong key.', nokey: 'No ADMIN_KEY is set on the server (at least 12 characters).', slow: 'Too many tries. Wait a minute.' }[v.error] ?? v.error); return v; };
const hover = (node, text) => { node.addEventListener('pointermove', (e) => { const t = $('tip'); t.textContent = text; t.style.display = 'block'; t.style.left = Math.min(e.clientX + 12, innerWidth - t.offsetWidth - 8) + 'px'; t.style.top = e.clientY - 36 + 'px'; }); node.addEventListener('pointerleave', () => { $('tip').style.display = 'none'; }); return node; };
const nice = (m) => { const p = 10 ** Math.floor(Math.log10(Math.max(1, m))); return [1, 2, 5, 10].map((k) => k * p).find((k) => k >= m); };

// Columns with a light grid. Each item: { label, tick, value }.
function columns(items, cls) {
  const W = items.length > 12 ? 960 : 460, H = 190, L = 38, B = 24, top = nice(Math.max(1, ...items.map((d) => d.value))), y = (v) => H - B - (v / top) * (H - B - 18), step = (W - L) / items.length, w = Math.min(24, step - 2);
  const g = svg('svg', { viewBox: '0 0 ' + W + ' ' + H, role: 'img', 'aria-label': items.map((d) => d.label + ': ' + d.value).join(', ') });
  for (const v of [0, top / 2, top]) if (Number.isInteger(v)) g.append(svg('line', { x1: L, x2: W, y1: y(v), y2: y(v) }), svg('text', { x: L - 8, y: y(v) + 4, 'text-anchor': 'end' }, num(v)));
  const most = Math.max(...items.map((d) => d.value));
  items.forEach((d, k) => {
    const x = L + step * k + (step - w) / 2, h = y(0) - y(d.value), r = Math.min(4, h);
    const bar = h ? 'M' + x + ' ' + y(0) + 'v' + -(h - r) + 'q0 ' + -r + ' ' + r + ' ' + -r + 'h' + (w - 2 * r) + 'q' + r + ' 0 ' + r + ' ' + r + 'v' + (h - r) + 'z' : '';
    const col = svg('g', {}, svg('rect', { x: L + step * k, y: 0, width: step, height: H - B, fill: 'transparent' }), svg('path', { d: bar, class: 'bar ' + (cls || '') }));
    if (d.value && d.value === most) col.append(svg('text', { x: x + w / 2, y: y(d.value) - 6, 'text-anchor': 'middle', class: 'cap' }, num(d.value)));
    if (d.tick) col.append(svg('text', { x: x + w / 2, y: H - 6, 'text-anchor': 'middle' }, d.tick));
    g.append(hover(col, d.label + ': ' + num(d.value)));
  });
  return g;
}
const bars = (items) => { const all = items.reduce((n, d) => n + d.value, 0) || 1, most = Math.max(1, ...items.map((d) => d.value)); return el('div', { className: 'rows' }, ...items.map((d) => { const i = el('i', { className: 'won' }); i.style.width = (d.value / most) * 100 + '%'; return hover(el('div', { className: 'row' }, el('span', { textContent: d.label }), el('div', {}, i), el('span', { textContent: num(d.value) + ' (' + Math.round((d.value / all) * 100) + '%)' })), d.label + ': ' + num(d.value)); })); };
const card = (cls, title, about, ...kids) => el('section', { className: cls }, el('h2', { textContent: title }), el('p', { textContent: about }), ...kids);

function draw(data) {
  const main = $('main'); while (main.children.length > 2) main.lastChild.remove();
  const sum = (what, level, detail) => data.rows.reduce((n, r) => n + (r.what === what && (level === undefined || r.level === level) && (detail === undefined || r.detail === detail) ? r.n : 0), 0);
  // Somebody who left and came back did not leave.
  const left = (level, d) => Math.max(0, sum('left', level, d) - sum('back', level, d));
  const fresh = sum('visit', '-', 'new'), visits = sum('visit'), started = sum('start'), done = sum('won') + sum('lost');
  const day = (k) => new Date(Date.parse(data.from) + k * 864e5).toISOString().slice(0, 10);
  const daily = Array.from({ length: data.days }, (_, k) => { const d = day(k), v = data.rows.reduce((n, r) => n + (r.what === 'visit' && r.day === d ? r.n : 0), 0); return { label: d, tick: k % Math.ceil(data.days / 7) === 0 ? d.slice(5) : '', value: v }; });
  main.append(el('section', {}, el('dl', {}, ...[['Visits', num(visits)], ['Returning', visits ? Math.round((sum('visit', '-', 'back') / visits) * 100) + '%' : 'none'], ['Games started', num(started)], ['Won', done ? Math.round((sum('won') / done) * 100) + '%' : 'none'], ['New visitors who play', fresh ? Math.min(100, Math.round((sum('first') / fresh) * 100)) + '%' : 'none'], ['Could not run', num(sum('broke'))]].map(([k, v]) => el('div', {}, el('dt', { textContent: k }), el('dd', { textContent: v }))))));
  if (!visits && !started) { main.append(el('p', { className: 'empty', textContent: 'Nothing has been counted in this period.' })); return strike(main); }
  main.append(card('', 'Visits per day', 'One per browser per day, for players who share counts', columns(daily)));
  const some = (list) => list.filter((d) => d.value).sort((a, b) => b.value - a.value), rowsOr = (list) => (list.length ? bars(list) : el('p', { className: 'empty', textContent: 'Nothing yet.' }));
  // The busiest by name, the rest together.
  const sites = () => {
    const all = some([...new Set(data.rows.filter((r) => r.what === 'from').map((r) => r.detail))].map((k) => ({ label: FROM[k] ?? k, value: sum('from', '-', k) })));
    const named = all.filter((d) => d.label !== FROM.other), top = named.slice(0, 12), rest = visits && all.reduce((n, d) => n + d.value, 0) - top.reduce((n, d) => n + d.value, 0);
    return rest > 0 ? [...top, { label: FROM.other, value: rest }] : top;
  };
  main.append(card('half', 'Where visits come from', 'Direct includes apps that do not say, such as most chats', rowsOr(sites())),
    card('half', 'What new visitors play first', 'On the day they first came', rowsOr(some(LEVELS.map((l) => ({ label: l, value: sum('first', l) }))))));

  const rows = LEVELS.map((l) => ({ l, start: sum('start', l), won: sum('won', l), lost: sum('lost', l), left: left(l) })).filter((r) => r.start + r.won + r.lost + r.left);
  main.append(card('', 'How games end', 'A loss that is taken back can end again, so ends may outnumber starts',
    el('div', { className: 'legend' }, ...['won', 'lost', 'left'].map((k) => el('span', {}, el('i', { className: k }), k[0].toUpperCase() + k.slice(1)))),
    el('table', {}, el('thead', {}, el('tr', {}, el('th', { textContent: 'Game' }), el('th', {}), ...['Started', 'Won', 'Lost', 'Left'].map((t) => el('th', { className: 'n', textContent: t })))),
      el('tbody', {}, ...rows.map((r) => { const all = r.won + r.lost + r.left || 1; return el('tr', {}, el('th', { textContent: r.l }), el('td', {}, el('div', { className: 'stack' }, ...['won', 'lost', 'left'].filter((k) => r[k]).map((k) => { const i = el('i', { className: k }); i.style.width = (r[k] / all) * 100 + '%'; return hover(i, k + ': ' + num(r[k]) + ' (' + Math.round((r[k] / all) * 100) + '%)'); }))), ...['start', 'won', 'lost', 'left'].map((k) => el('td', { className: 'n', textContent: num(r[k]) }))); })))));

  const pick = el('select', { ariaLabel: 'Game' }, ...rows.map((r) => el('option', { value: r.l, textContent: r.l }))), hole = el('div'), hole2 = el('div');
  pick.value = rows.slice().sort((a, b) => b.left - a.left)[0]?.l ?? '';
  const tenths = (f) => Array.from({ length: 10 }, (_, k) => ({ label: k * 10 + ' to ' + (k + 1) * 10 + '% cleared', tick: k * 10 + '%', value: f(String(k)) }));
  const quit = () => { hole.replaceChildren(columns(tenths((d) => left(pick.value, d)), 'b')); hole2.replaceChildren(columns(tenths((d) => sum('lost', pick.value, d)))); };
  pick.onchange = quit; quit();
  main.append(card('half', 'Where players leave', 'Unfinished games nobody came back to, by share of the block cleared', hole), card('half', 'Where players hit a mine', 'The same game, by share of the block cleared', hole2));
  main.lastChild.previousSibling.querySelector('p').after(pick);
  main.append(card('half', 'Device', 'Share of visits', bars([['Touch', 'touch'], ['Computer', 'desk']].map(([label, k]) => ({ label, value: sum('device', '-', k) })))),
    card('half', 'When it could not run', 'No 3D graphics on the device, or a fault in the game', rowsOr(some([['No graphics', 'graphics'], ['Fault', 'crash']].map(([label, k]) => ({ label, value: sum('broke', '-', k) }))))));
  strike(main);
}
function strike(main) {
  const day = el('input', { type: 'date', ariaLabel: 'Day', required: true, value: new Date().toISOString().slice(0, 10) }), name = el('input', { ariaLabel: 'Name', placeholder: 'Name on the board', required: true }), out = el('p', { role: 'status' });
  const f = el('form', {}, day, name, el('button', { textContent: 'Remove name' }), el('button', { textContent: 'Remove time too', value: 'whole' }));
  f.onsubmit = async (e) => { e.preventDefault(); try { const r = await post('strike', { day: day.value, name: name.value, whole: e.submitter.value === 'whole' }); out.textContent = r.changed ? 'Done.' : 'No such name that day.'; } catch (x) { out.textContent = x.message; } };
  main.append(card('', 'Take a name off a leaderboard', 'Or the whole entry, if the time cannot be real', f, out));
}
$('open').onsubmit = async (e) => { e.preventDefault(); $('note').textContent = 'Loading...'; try { draw(await post('stats', { days: +$('days').value })); $('note').textContent = ''; } catch (x) { $('note').textContent = x.message; } };
</script></html>`;
