import { Fragment, type JSX, type RefObject } from 'preact';
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { NAMES, later, type Bar, type Day, type Ends, type Tenth } from './figures';
import { brief, full, many, num, percent, weekday } from './say';

/* Drawn to the width there is, in whole pixels, so text keeps its size and edges stay sharp on a phone. */

const HEIGHT = 170, WIDEST = 24, LETTER = 7.5;

/** Two colours and what they stand for. The first one stands at the bottom. */
type Series = readonly [{ name: string; tone: string }, { name: string; tone: string }];
interface Column { title: string; parts: [number, number]; /** What both are together, in words. */ sum?: string; /** Said instead of two zeros that nobody counted. */ none?: string }
/** A label under the axis: where, counted in columns from the left edge, and how wide it may be thought to be. */
interface Tick { at: number; text: string; under?: string }

function useWidth(ref: RefObject<HTMLElement | null>) {
  const [width, setWidth] = useState(0);
  useLayoutEffect(() => {
    const el = ref.current!, look = () => setWidth(Math.floor(el.clientWidth));
    look();
    const eye = new ResizeObserver(look);
    eye.observe(el);
    return () => eye.disconnect();
  }, []);
  return width;
}

/** Whole numbers only, at most five lines. */
export function scale(most: number) {
  let step = 1;
  for (let ten = 1; ; ten *= 10) { const s = [1, 2, 5].find((k) => most / (k * ten) <= 4); if (s) { step = s * ten; break; } }
  const top = Math.max(1, Math.ceil(most / step)) * step;
  return Array.from({ length: top / step + 1 }, (_, k) => k * step);
}

export const Legend = ({ series }: { series: Series }) => <p class="legend" aria-hidden="true">{series.map((s) => <span key={s.name}><i class={s.tone} />{s.name}</span>)}</p>;

function Columns({ label, series, cols, ticks, width, spare = 0 }: { label: string; series: Series; cols: Column[]; ticks: (pitch: number, room: number) => Tick[]; width: number; /** Room kept free on the right, for half of the last label. */ spare?: number }) {
  const [at, setAt] = useState<number | null>(null), [stop, setStop] = useState(cols.length - 1);
  const plot = useRef<HTMLDivElement>(null), tip = useRef<HTMLDivElement>(null);
  const sums = cols.map((c) => c.parts[0] + c.parts[1]), lines = scale(Math.max(...sums)), top = lines.at(-1)!;
  const gutter = Math.ceil(num(top).length * LETTER) + 10, room = width - gutter - spare, pitch = room / cols.length;
  // Edges fall on the screen's own pixels, so no column is blurred.
  const left = (k: number) => Math.round(pitch * k * devicePixelRatio) / devicePixelRatio;
  const wide = Math.max(1, Math.min(WIDEST, Math.floor(pitch - (pitch < 6 ? 1 : 2)))), y = (n: number) => Math.round((n / top) * HEIGHT);
  const totals = top < 10_000 && sums.every((n) => num(n).length * 8 + 4 <= pitch), here = at !== null && cols[at] ? at : null, home = Math.min(stop, cols.length - 1);

  // Above its column, but never past the sides of the chart.
  useLayoutEffect(() => {
    if (here === null || !tip.current) return;
    const w = tip.current.offsetWidth, middle = pitch * (here + 0.5);
    tip.current.style.left = `${Math.round(Math.max(-gutter, Math.min(room - w, middle - w / 2)))}px`;
    tip.current.style.bottom = `${y(sums[here]!) + (totals ? 26 : 8)}px`;
  });
  // A finger leaves its tooltip standing, until it touches something else.
  useEffect(() => {
    if (here === null) return;
    const away = (e: PointerEvent) => { if (!plot.current?.contains(e.target as Node)) setAt(null); };
    document.addEventListener('pointerdown', away);
    return () => document.removeEventListener('pointerdown', away);
  }, [here === null]);

  const point = (e: PointerEvent) => {
    const k = Math.floor((e.clientX - plot.current!.getBoundingClientRect().left) / pitch);
    setAt(k >= 0 && k < cols.length ? k : null);
  };
  const keys = (e: KeyboardEvent) => {
    if (e.key === 'Escape') return setAt(null);
    const next = { ArrowLeft: home - 1, ArrowRight: home + 1, Home: 0, End: cols.length - 1 }[e.key];
    if (next === undefined) return;
    e.preventDefault();
    if (next < 0 || next >= cols.length) return;
    setStop(next);
    plot.current?.querySelectorAll<HTMLElement>('.col')[next]?.focus();
  };
  const read = (c: Column) => `${c.title}: ${c.none ?? `${c.sum ? `${c.sum}, ` : ''}${series.map((s, k) => `${num(c.parts[k]!)} ${s.name.toLowerCase()}`).join(', ')}`}`;
  return (
    <div class="chart" style={{ paddingLeft: `${gutter}px`, paddingRight: `${spare}px` }}>
      <div class="plot" ref={plot} style={{ height: `${HEIGHT}px` }} role="group" aria-label={label} onPointerMove={point} onPointerDown={point} onPointerLeave={(e) => { if (e.pointerType === 'mouse') setAt(null); }} onKeyDown={keys}>
        {lines.map((n) => <div key={n} class="rule" style={{ bottom: `${y(n)}px` }} aria-hidden="true"><span>{num(n)}</span></div>)}
        {cols.map((c, k) => {
          const h = c.parts.some(Boolean) ? Math.max(2, y(sums[k]!)) : 0, low = c.parts[1] ? (c.parts[0] ? Math.max(1, Math.min(h - 3, y(c.parts[0]))) : 0) : h, high = h - low - (low && c.parts[1] ? 2 : 0);
          return (
            <div key={k} class="col" role="img" aria-label={read(c)} data-on={k === here} tabIndex={k === home ? 0 : -1} style={{ left: `${left(k)}px`, width: `${left(k + 1) - left(k)}px` }}
              onFocus={() => { setAt(k); setStop(k); }} onBlur={() => setAt(null)}>
              {totals && sums[k]! > 0 && <b>{num(sums[k]!)}</b>}
              {c.parts[1] > 0 && <i class={series[1].tone} style={{ width: `${wide}px`, height: `${Math.max(1, high)}px` }} />}
              {low > 0 && <i class={series[0].tone} style={{ width: `${wide}px`, height: `${low}px` }} />}
            </div>
          );
        })}
        {here !== null && <div class="tip" ref={tip} aria-hidden="true">
          <b>{cols[here]!.title}</b>
          {cols[here]!.none ?? cols[here]!.sum}
          {!cols[here]!.none && series.map((s, k) => <span key={s.name}><i class={s.tone} />{num(cols[here]!.parts[k]!)} {s.name.toLowerCase()}</span>)}
        </div>}
      </div>
      <div class="ticks" aria-hidden="true">
        {ticks(pitch, room).map((t) => <span key={t.at} style={{ left: `${Math.round(pitch * t.at)}px` }}>{t.text}{t.under && <small>{t.under}</small>}</span>)}
      </div>
    </div>
  );
}

// ------------------------------------------------------------------ visits

const VISITS = [{ name: 'New', tone: 'won' }, { name: 'Returning', tone: 'left' }] as const;

/** Whole weeks, from Monday, where single days would be too thin to see. `days` tells a part week from a full one. */
export function weeks(daily: Day[]) {
  const out: (Day & { days: number })[] = [];
  for (const d of daily) {
    const monday = later(d.day, -((new Date(d.day).getUTCDay() + 6) % 7)), last = out.at(-1);
    if (last?.day === monday) { last.fresh += d.fresh; last.back += d.back; last.days++; } else out.push({ ...d, day: monday, days: 1 });
  }
  return out;
}

export function Visits({ daily, first, about }: { daily: Day[]; /** The day counting began. */ first: string | null; about: string }) {
  const box = useRef<HTMLDivElement>(null), width = useWidth(box);
  const weekly = daily.length > 120 || (width > 0 && (width - 40) / daily.length < 6);
  const days: (Day & { days?: number })[] = weekly ? weeks(daily) : daily, last = days.length - 1, short = weekly && last > 0 && days[0]!.days! < 7 ? many(days[0]!.days!, 'day') : '';
  const title = (k: number) => {
    const d = days[k]!;
    if (!weekly) return k === last ? 'Today so far' : full(d.day);
    return `Week of ${brief(d.day)}${k === last ? ' so far' : k === 0 && short ? `, ${short}` : ''}`;
  };
  const ticks = (pitch: number, room: number): Tick[] => {
    const now = weekly ? 'This week' : 'Today', half = (now.length * LETTER) / 2, say = pitch >= 84 ? weekday : brief;
    const end = Math.min(last + 0.5, last + 1 - (half - 8) / pitch), step = (weekly ? [1, 2, 4, 8, 13, 26] : days.length > 14 ? [7, 14, 28] : [1, 2, 7]).find((s) => s * pitch >= 54) ?? 28;
    const out: Tick[] = [{ at: end, text: now, under: 'so far' }];
    for (let k = last - step; k >= 0; k -= step) if ((end - k - 0.5) * pitch > half + 26 && (k + 0.5) * pitch < room) out.push({ at: k + 0.5, text: say(days[k]!.day) });
    // A part of a week looks like a collapse unless it says so.
    return short ? [{ at: 0.5, text: say(days[0]!.day), under: short }, ...out.filter((t) => (t.at - 0.5) * pitch >= 54)] : out;
  };
  return (
    <section class="panel">
      <div class="head"><h2>{weekly ? 'Visits per week' : 'Visits per day'}</h2><Legend series={VISITS} /></div>
      <p class="about">{about}</p>
      <div ref={box}>{width > 0 && <Columns key={`${weekly} ${days[0]!.day}`} label={weekly ? 'Visits per week' : 'Visits per day'} series={VISITS} width={width} ticks={ticks} cols={days.map((d, k) => ({ title: title(k), parts: [d.fresh, d.back], sum: many(d.fresh + d.back, 'visit'), none: !weekly && first && d.day < first ? 'Not counted yet' : undefined }))} />}</div>
    </section>
  );
}

// ------------------------------------------------------------------ where games stop

const STOPS = [{ name: 'Lost', tone: 'lost' }, { name: 'Left', tone: 'left' }] as const;

export function Stops({ tenths, picker }: { tenths: Tenth[]; picker: JSX.Element }) {
  const box = useRef<HTMLDivElement>(null), width = useWidth(box);
  const sums = tenths.map((t) => t.lost + t.left), all = sums.reduce((n, x) => n + x, 0), most = Math.max(...sums), k = sums.indexOf(most);
  const where = k ? `${k * 10} to ${k * 10 + 10}%` : 'less than 10%';
  const say = !all ? 'No game was lost or left.'
    : all < 10 ? `Only ${many(all, 'game')} so far, too few to say where.`
    : most * 2 > all ? `Most stop with ${where} cleared.`
    // A tie has no peak to name.
    : sums.filter((n) => n === most).length > 1 ? `${num(all)} games were lost or left.` : `They stop most often with ${where} cleared.`;
  const ticks = (pitch: number): Tick[] => Array.from({ length: 11 }, (_, n) => n).filter((n) => pitch >= 44 || n % 2 === 0).map((n) => ({ at: n, text: `${n * 10}%` }));
  return (
    <section class="panel aside">
      <div>
        <h2>Where games stop</h2>
        <p class="lead" role="status">{say}</p>
        {picker}
        <Legend series={STOPS} />
      </div>
      <div ref={box}>{width > 0 && <Columns label="Games lost and left, by share of the block cleared" series={STOPS} width={width} spare={14} ticks={ticks} cols={tenths.map((t, n) => ({ title: `${n * 10} to ${n * 10 + 10}% cleared`, parts: [t.lost, t.left] }))} />}
        <p class="axis" aria-hidden="true">Share of the block cleared</p></div>
    </section>
  );
}

// ------------------------------------------------------------------ bars lying down

/** Name and number above, so a long name has the whole line. */
export function Bars({ bars }: { bars: Bar[] }) {
  const all = bars.reduce((n, b) => n + b.n, 0);
  return (
    <ul class="bars">
      {bars.map((b) => <li key={b.label}>
        <span>{b.label.split(/(?<=\.)/).map((part, k) => <Fragment key={k}>{k > 0 && <wbr />}{part}</Fragment>)}</span><b>{num(b.n)}</b>{all >= 10 && <em>{percent(b.n, all)}</em>}
        <i class="track"><i style={{ width: `${(b.n / (all || 1)) * 100}%` }} /></i>
      </li>)}
    </ul>
  );
}

const ENDS = [['won', 'Won'], ['lost', 'Lost'], ['left', 'Left']] as const;

/** One table: on a phone each row becomes a block, with the counts under the bar. */
export const EndsTable = ({ ends }: { ends: Ends[] }) => (
  <div class="ends" role="table" aria-label="How games end">
    <div class="titles" role="row">
      <span role="columnheader">Game</span>
      {ENDS.map(([k, name]) => <span key={k} role="columnheader"><i class={k} />{name}</span>)}
      <span role="columnheader">Started</span>
    </div>
    {ends.map((e) => (
      <div key={e.level} role="row">
        <span class="game" role="rowheader">{NAMES[e.level]}</span>
        <span class="stack" aria-hidden="true">{ENDS.map(([k]) => e[k] > 0 && <i key={k} class={k} style={{ flexGrow: String(e[k]) }} />)}</span>
        {ENDS.map(([k, name]) => <span key={k} class="n" role="cell"><i class={k} aria-hidden="true" />{num(e[k])}<em> {name.toLowerCase()}</em></span>)}
        <span class="n all" role="cell">{num(e.started)}<em> started</em></span>
      </div>
    ))}
  </div>
);
