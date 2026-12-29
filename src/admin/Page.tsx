import type { ComponentChildren } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { readRaw, write } from '../app/store';
import { Face, Led, Wordmark, type Mood } from '../ui/icons';
import { radioKeys } from '../ui/keys';
import { Board } from './Board';
import { Bars, EndsTable, Stops, Visits } from './charts';
import { FIRST_SINCE, NAMES, TIME_FROM, later, type Bar, type Figures, type Share } from './figures';
import { PERIODS, choose, numbers, open, refresh, shut, state } from './desk';
import { clock, date, long, many, moment, num, percent } from './say';
import { UNCOUNTED, type Level, type Stats } from './wire';

/** Below this many, a percentage says more than anybody knows. */
const ENOUGH = 10;

// ------------------------------------------------------------------ the bar

const crashed = (s: Stats) => s.rows.some((r) => r.day === s.today && r.what === 'broke' && r.detail === 'crash');
function mood(f: Figures | null, s: Stats | null): Mood {
  if (state.value.busy || state.value.door === 'asking' && !state.value.trouble) return 'tense';
  if (state.value.door !== 'open') return state.value.door === 'asking' ? 'dead' : 'fine';
  if (state.value.trouble || !f || !s || crashed(s)) return 'dead';
  const earlier = f.daily.filter((d) => s.first && d.day >= s.first && d.day < s.today);
  return earlier.length >= 3 && earlier.every((d) => d.fresh + d.back < f.today.visits) ? 'cool' : 'fine';
}

const Counter = ({ name, n }: { name: string; n: number | undefined }) => (
  <div class="counter"><span role="img" aria-label={`${name}: ${n === undefined ? 'not known' : num(n)}`}><Led text={n === undefined ? '---' : String(n).padStart(3, '0')} /></span><span aria-hidden="true">{name}</span></div>
);

function Bar3() {
  const { stats, door, busy } = state.value, f = numbers.value;
  return (
    <div class="bar">
      <Counter name="Visits today" n={f?.today.visits} />
      <button class="key face-key" aria-label="Load again" title="Load again" disabled={door === 'shut'} aria-busy={busy} onClick={() => { if (!busy) void refresh(); }}><Face mood={mood(f, stats)} /></button>
      <Counter name="Games today" n={f?.today.started} />
    </div>
  );
}

function Periods() {
  const { days, at, busy, trouble, stats } = state.value;
  return (
    <div class="periods">
      <div role="radiogroup" aria-label="Period" onKeyDown={radioKeys}>
        {PERIODS.map(([d, name]) => <button key={d} type="button" class="key" role="radio" aria-checked={d === days} tabIndex={d === days ? 0 : -1} onClick={() => choose(d)}>{name}</button>)}
      </div>
      <p role="status" data-bad={!!trouble}>{trouble ? `${trouble}${stats ? ` Still showing ${PERIODS.find(([d]) => d === stats.days)![1].toLowerCase()}, loaded ${moment(at)}.` : ''}` : busy ? 'Loading' : `${stats && crashed(stats) ? 'The game crashed today. ' : ''}Loaded ${moment(at)}`}</p>
    </div>
  );
}

// ------------------------------------------------------------------ figures

const EARLY = 'Too early';
/** What a figure says: the value, and one line about what it is out of. */
type Say = [value: string, line: string];
const part = (s: Share, of: string, small: string): Say => (s.of >= ENOUGH ? [percent(s.n, s.of), `${num(s.n)} of ${num(s.of)}${of}`] : [`${s.n} of ${s.of}`, small]);
const BEFORE: Record<number, string> = { 1: 'in all of yesterday', 365: 'the year before' };

function Numbers({ f, s }: { f: Figures; s: Stats }) {
  const { today, first, days } = s, then = BEFORE[days] ?? `the ${days} days before`, { graphics, crash } = f.broke;
  const since = !first ? 'Nothing counted yet' : first >= later(today, 1 - days) ? `Counted from ${date(first)}` : 'Nothing earlier to compare with yet';
  const all: [name: string, ...Say][] = [
    ['Visits', num(f.visits), f.before ? `${num(f.before.visits)} ${then}` : since],
    ['Games started', num(f.started), f.before ? `${num(f.before.started)} ${then}` : first ? `In ${many(f.visits, 'visit')}` : since],
    ['Time played', long(f.time), f.timeBefore !== null ? `${long(f.timeBefore)} ${then}` : later(today, 1 - days) <= TIME_FROM ? `Counted from ${date(TIME_FROM)}` : 'Nothing earlier to compare with yet'],
    ['Time per visit', ...(f.each ? [long(f.each.seconds), `In ${many(f.each.visits, 'visit')}`] : [EARLY, today <= TIME_FROM ? 'Needs a whole day' : 'No visits yet']) satisfies Say],
    ['New visitors who play', ...(f.played ? part(f.played, '', 'New visitors') : [EARLY, today < FIRST_SINCE ? `Counted from ${date(FIRST_SINCE)}` : 'Nobody new yet'] satisfies Say)],
    // Of visits, not of people: nobody is followed, so how many come back cannot be known.
    ['Returning visits', ...(f.returned ? part(f.returned, ' visits', 'Visits') : [EARLY, !first || first >= today ? 'Needs a second day' : 'No visits yet'] satisfies Say)],
    ['Games won', ...(f.won ? part(f.won, ' finished', 'Finished games') : [EARLY, 'No finished games yet'] satisfies Say)],
    ['Could not run', num(graphics + crash), [graphics && `${num(graphics)} without 3D graphics`, crash && many(crash, 'crash', 'crashes')].filter(Boolean).join(', ') || 'Nobody'],
  ];
  return (
    <section class="panel" aria-label="Figures">
      <dl class="figures">{all.map(([name, value, line]) => (
        <div key={name}><dt>{name}</dt><dd class="value" data-early={value === EARLY}>{value}</dd><dd class="line">{line}</dd></div>
      ))}</dl>
    </section>
  );
}

// ------------------------------------------------------------------ the rest

const Half = ({ title, about, children }: { title: string; about?: string; children: ComponentChildren }) => <section class="panel half"><h2>{title}</h2>{about && <p class="about">{about}</p>}{children}</section>;
const BarsOr = ({ bars, none = 'Nothing yet.' }: { bars: Bar[]; none?: string }) => (bars.length ? <Bars bars={bars} /> : <p class="empty">{none}</p>);

function Played({ f, s }: { f: Figures; s: Stats }) {
  const [asked, setLevel] = useState<Level | ''>('');
  // A period without that game falls back to all of them.
  const level = f.ends.some((e) => e.level === asked) ? asked : '';
  return <>
    <Half title="Where visits come from" about="Direct includes apps that do not say, such as most chats."><BarsOr bars={f.from} /></Half>
    <Half title="What new visitors play first" about="On the day they first came."><BarsOr bars={f.first} none={s.today < FIRST_SINCE ? `Counted from ${date(FIRST_SINCE)}.` : undefined} /></Half>
    <section class="panel"><h2>How games end</h2><p class="about">A loss that is taken back can end again, so ends may outnumber starts. Left is approximate.</p>
      {f.ends.length ? <EndsTable ends={f.ends} /> : <p class="empty">Nothing yet.</p>}</section>
    {f.ends.length > 0 && <Stops tenths={f.tenths(level || undefined)} picker={
      <div class="pick"><select class="key" aria-label="Game" value={level} onChange={(e) => setLevel(e.currentTarget.value as Level | '')}>
        <option value="">All games</option>{f.ends.map((e) => <option key={e.level} value={e.level}>{NAMES[e.level]}</option>)}
      </select><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 8h16l-8 9z" /></svg></div>} />}
  </>;
}

function Counting({ today }: { today: string }) {
  const [out, setOut] = useState(readRaw<unknown>(UNCOUNTED) === true), start = new Date(today).getTime(), local = new Date(start);
  const at = !local.getHours() && !local.getMinutes() ? 'at midnight' : `at ${clock(start)}`;
  return (
    <Half title="Counting">
      <div class="flip">
        <p role="status"><b>{out ? 'This browser is not counted' : 'This browser is counted'}</b><small>{out ? 'Your visits and games here stay out of the numbers.' : 'Your own visits and games count too.'}</small></p>
        <button class="key" onClick={() => { write(UNCOUNTED, out ? null : true); setOut(!out); }}>{out ? 'Count it again' : 'Stop counting it'}</button>
      </div>
      <p class="about">A day here starts {at} your time.</p>
    </Half>
  );
}

function Everything({ f, s }: { f: Figures; s: Stats }) {
  const some = f.visits + f.started + f.ends.length + f.broke.graphics + f.broke.crash > 0;
  const began = s.first && f.daily[0] && s.first > f.daily[0].day ? ` Counting began on ${date(s.first)}.` : '';
  return <>
    <Numbers f={f} s={s} />
    {some ? <>
      {s.days > 1 && <Visits daily={f.daily} first={s.first} about={`One per browser per day. Players who turned counting off are missing.${began}`} />}
      <Played f={f} s={s} />
    </> : <section class="panel"><p class="empty">{s.first ? (s.days === 1 ? 'Nothing has been counted today yet.' : 'Nothing was counted in this period.') : 'Nothing has been counted yet. Numbers appear with the first visit.'}</p></section>}
    <Board first={s.first} />
    {some && <Half title="Device"><BarsOr bars={[{ label: 'Touch', n: f.device.touch }, { label: 'Computer', n: f.device.desk }].filter((b) => f.device.touch + f.device.desk > 0 || b.n)} /></Half>}
    <Counting today={s.today} />
  </>;
}

// ------------------------------------------------------------------ signing in

function Locked() {
  const { busy, trouble } = state.value, key = useRef<HTMLInputElement>(null);
  // Wrong: ready to be typed over.
  useEffect(() => { if (trouble) key.current?.select(); }, [trouble]);
  return (
    <form class="panel open" onSubmit={(e) => { e.preventDefault(); if (!busy && key.current?.value) void open(key.current.value); }}>
      <input class="unseen" type="text" name="username" autocomplete="username" value="owner" readOnly tabIndex={-1} aria-hidden="true" />
      <label for="key">Key</label>
      <div><input id="key" name="password" class="well" type="password" autocomplete="current-password" required ref={key} aria-describedby="why" aria-invalid={!!trouble} />
        <button class="key">Open</button></div>
      <p id="why" role="alert">{trouble}</p>
    </form>
  );
}

export function Page() {
  const { door, stats, trouble } = state.value, f = numbers.value;
  return (
    <main data-door={door}>
      <header><Wordmark />{door === 'open' && <button class="key small" onClick={() => void shut()}>Lock</button>}</header>
      <Bar3 />
      {door === 'shut' && <Locked />}
      {door === 'asking' && !trouble && <p class="about" role="status">Loading</p>}
      {door === 'asking' && trouble && <section class="panel"><p class="alarm" role="alert">{trouble} <button class="link" onClick={() => void refresh()}>Try again</button></p></section>}
      {door === 'open' && stats && f && <><Periods /><Everything f={f} s={stats} /></>}
    </main>
  );
}
