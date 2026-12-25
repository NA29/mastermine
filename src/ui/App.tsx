import { useEffect, useRef } from 'preact/hooks';
import type { ComponentChildren } from 'preact';
import { useComputed } from '@preact/signals';
import * as a from '../app/session';
import { TUTORIAL } from '../app/tutorial';
import { STOPS, daily, dayKey } from '../core/levels';
import { SHAPE_NAMES } from '../core/topology';
import { readRaw, type RunKind } from '../app/store';
import { sound } from '../audio/sound';
import { Icon } from './icons';
import { radioKeys } from './keys';
import { Dive, Expedition, Help, Logbook, Pause, Settings } from './panels';

const { session } = a;

export const App = () => (
  <>
    {a.screen.value === 'title' ? <Title /> : <Hud />}
    <Sheet />
    <Toast />
    <p class="unseen" role="status" aria-live="polite">{a.spoken.value}</p>
  </>
);

// ------------------------------------------------------------------ title

function Title() {
  const taught = !!readRaw('taught') || Object.keys(a.log.value.entries).length > 0;
  const day = daily(dayKey());
  const done = a.log.value.dailies[day.day];
  const streak = a.dailyStreak();
  const cleared = Object.keys(a.log.value.stars).length;
  const date = new Date().toLocaleDateString('en', { weekday: 'long', day: 'numeric', month: 'long' });
  const go = (p: a.Panel) => () => { sound.tick(); a.panel.value = p; };
  const run = a.saved.value;
  return (
    <main class="title">
      <header>
        <h1>Fathom</h1>
        <p>Minesweeper with depth</p>
      </header>
      <nav aria-label="Play">
        {run && <button class="go lead" onClick={() => session.resume()}><b>Continue</b><span>{describe(run.run)}, {a.formatTime(run.seconds)} in</span></button>}
        {!taught && <button class={`go ${run ? '' : 'lead'}`} onClick={() => session.tutorial()}><b>Learn to play</b><span>Two minutes, on a small block</span></button>}
        <button class={`go ${run || !taught ? '' : 'lead'}`} onClick={go('dive')}><b>Free dive</b><span>Pick a size, a shape and the rules</span></button>
        <button class="go" onClick={() => session.daily()}>
          <b>Daily dive</b>
          <span>{a.dailyWaiting() ? `In progress, ${a.formatTime(a.savedDaily.value!.seconds)} in` : done ? `Cleared in ${a.formatTime(done.time)}` : `${date}, ${SHAPE_NAMES[day.spec.shape].toLowerCase()}`}{streak > 1 ? `, ${streak} days running` : ''}</span>
        </button>
        <button class="go" onClick={go('expedition')}><b>Expedition</b><span>{cleared ? `${cleared} of ${STOPS.length} stops cleared` : `${STOPS.length} stops, from the surface to the trench`}</span></button>
      </nav>
      <footer>
        <button onClick={go('logbook')}>Logbook</button>
        <button onClick={go('settings')}>Settings</button>
        <button onClick={go('help')}>How to play</button>
      </footer>
    </main>
  );
}

export function describe(r: RunKind): string {
  switch (r.kind) {
    case 'free': return r.label;
    case 'daily': return 'Daily dive';
    case 'stop': return `${r.id}. ${STOPS[r.id - 1]!.name}`;
    case 'tutorial': return 'First lesson';
  }
}

// ------------------------------------------------------------------ in play

function Hud() {
  const time = useComputed(() => a.formatTime(a.seconds.value));
  const over = a.status.value === 'won' || a.status.value === 'lost';
  const sweep = a.spec.value?.mode === 'sweep';
  const mark = sweep ? 'Defuse' : 'Flag';
  const pick = (t: a.Tool) => () => { a.tool.value = t; sound.tick(); };
  return (
    <>
      <div class="top">
        <button class="round" aria-label="Menu" title="Menu (Esc)" onClick={() => { sound.tick(); a.panel.value = 'pause'; }}><Icon name="menu" /></button>
        <div class="gauges">
          <div class="mines" role="status" aria-label={`${a.minesLeft.value} mines left`}><Icon name={sweep ? 'defuse' : 'flag'} /><b>{a.minesLeft.value}</b></div>
          <div class="clock" role="timer" aria-label="Time"><b>{time}</b></div>
        </div>
        <span class="where">{describe(a.run.value)}</span>
        <button class="round" aria-label="New board" title="New board (N)" onClick={() => session.again()}><Icon name="again" /></button>
      </div>
      <div class="bar" aria-hidden="true"><i style={{ transform: `scaleX(${a.progress.value})` }} /></div>
      {!over && a.peelMax.value > 0 && !a.lesson.value?.goal && <DepthGauge />}
      <div class="bottom">
        <Note />
        {over ? <Outcome /> : (
          <div class="dock">
            <div class="tools" role="radiogroup" aria-label="Tap action" data-tool={a.tool.value} onKeyDown={radioKeys}>
              <button role="radio" aria-checked={a.tool.value === 'open'} tabIndex={a.tool.value === 'open' ? 0 : -1} title="Open (T to switch)" onClick={pick('open')}><Icon name="open" /><span>Open</span></button>
              <button role="radio" aria-checked={a.tool.value === 'mark'} tabIndex={a.tool.value === 'mark' ? 0 : -1} title={`${mark} (T to switch)`} onClick={pick('mark')}><Icon name={sweep ? 'defuse' : 'flag'} /><span>{mark}</span></button>
            </div>
            <button class="aid" aria-pressed={a.spread.value > 0} title="Pull the cubes apart (X)" onClick={() => session.setSpread(a.spread.value ? 0 : 0.7)}><Icon name="spread" /><span>Spread</span></button>
            <button class="aid" title="Show the next move (H)" onClick={() => session.askHint()}><Icon name="hint" /><span>Hint</span></button>
          </div>
        )}
      </div>
    </>
  );
}

/** Drag down to dive through the layers. */
function DepthGauge() {
  const track = useRef<HTMLDivElement>(null);
  const max = a.peelMax.value, v = a.peel.value;
  const from = (e: PointerEvent) => {
    const r = track.current!.getBoundingClientRect();
    session.setPeel(((e.clientY - r.top) / r.height) * max);
  };
  return (
    <div class="depth" data-on={v > 0}>
      <span class="cap">Peel</span>
      <div
        ref={track} class="track" role="slider" tabIndex={0} aria-label="Peel layers" aria-orientation="vertical"
        aria-valuemin={0} aria-valuemax={max} aria-valuenow={v} aria-valuetext={v ? `${v} layers hidden` : 'All layers shown'}
        title="Hide outer layers (Q and E, or Shift and scroll)"
        onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); from(e); }}
        onPointerMove={(e) => { if (e.currentTarget.hasPointerCapture(e.pointerId)) from(e); }}
        onKeyDown={(e) => {
          const d = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key];
          if (d) { e.preventDefault(); session.setPeel(v + d); }
        }}
      >
        {Array.from({ length: max + 1 }, (_, k) => <i key={k} data-past={k <= v} style={{ top: `${(k / max) * 100}%` }} />)}
        <b style={{ top: `${(v / max) * 100}%` }}>{v || ''}</b>
      </div>
    </div>
  );
}

/** One line of help at a time: a lesson, a hint, or what the lens is doing. */
function Note() {
  const lesson = a.lesson.value, h = a.hint.value;
  if (h) return <section class="note hint" key={h.text} aria-live="polite"><p>{h.text}</p><button class="x" aria-label="Dismiss hint" onClick={() => session.clearHint()}><Icon name="close" /></button></section>;
  if (lesson) {
    const n = TUTORIAL.lessons.indexOf(lesson) + 1;
    return <section class="note" key={lesson.title} aria-live="polite"><small>{n} of {TUTORIAL.lessons.length}</small><h2>{lesson.title}</h2><p>{lesson.text(a.pointer.value)}</p></section>;
  }
  if (a.focusing.value) return <section class="note slim"><button onClick={() => session.unfocus()}>Show the whole block</button></section>;
  return null;
}

function Outcome() {
  const r = a.result.value, k = a.run.value;
  if (!r) return null;
  const next = k.kind === 'stop' ? STOPS[k.id] : undefined;
  const share = async () => {
    const s = a.spec.value!;
    const text = `Fathom daily dive, ${k.kind === 'daily' ? k.day : ''}\n${SHAPE_NAMES[s.shape]} ${s.dims.join('×')}, ${s.mines} mines\n${r.won ? `Cleared in ${a.formatTime(r.seconds)}${r.assisted ? ' with help' : ''}` : 'Lost to the deep'}${a.dailyStreak() > 1 ? `, ${a.dailyStreak()} days running` : ''}`;
    try {
      if (navigator.share && a.coarse.value) await navigator.share({ text });
      else { await navigator.clipboard.writeText(text); a.say('Result copied.'); }
    } catch (e) { if ((e as Error).name !== 'AbortError') a.say('Could not copy the result.'); }
  };
  const again = k.kind === 'free' ? 'New board' : k.kind === 'tutorial' ? 'Repeat lesson' : 'Try again';
  return (
    <section class={`outcome ${r.won ? 'won' : 'lost'}`} aria-live="assertive">
      <div class="words">
        <h2>{r.won ? (k.kind === 'tutorial' ? 'Lesson learned' : 'All clear') : r.cause === 'misdefused' ? 'That one was not a mine' : 'You hit a mine'}</h2>
        <p>
          <b class="big">{a.formatTime(r.seconds)}</b>
          {r.won && r.stars > 0 && <Stars n={r.stars} />}
          <span>{r.record ? 'New best time' : r.assisted && r.won ? 'With help, so no record' : r.best !== null ? `Best ${a.formatTime(r.best)}` : r.won ? '' : `${Math.round(a.progress.value * 100)}% cleared`}</span>
          {r.won && k.kind === 'stop' && r.stars < 3 && <span>{r.stars === 1 ? 'No help for a second star' : `Under ${a.formatTime(STOPS[k.id - 1]!.par)} for a third star`}</span>}
        </p>
      </div>
      <div class="acts">
        {!r.won && <button onClick={() => session.rewind()}><Icon name="back" />Take it back</button>}
        {k.kind === 'daily' && <button onClick={share}><Icon name="share" />Share</button>}
        {r.won && k.kind === 'tutorial' ? <button class="lead" onClick={() => { a.panel.value = 'dive'; }}>Pick a dive</button>
          : r.won && next ? <><button onClick={() => session.again()}>{again}</button><button class="lead" onClick={() => session.stop(next.id)}>Next: {next.name}</button></>
          : <button class="lead" onClick={() => session.again()}>{again}</button>}
      </div>
    </section>
  );
}

export const Stars = ({ n }: { n: number }) => (
  <span class="stars" role="img" aria-label={`${n} of 3 stars`}>{[1, 2, 3].map((k) => <i key={k} data-on={k <= n}><Icon name="star" /></i>)}</span>
);

// ------------------------------------------------------------------ sheets

const SHEETS: Record<Exclude<a.Panel, null>, [string, () => ComponentChildren]> = {
  dive: ['Free dive', Dive], expedition: ['Expedition', Expedition], logbook: ['Logbook', Logbook],
  settings: ['Settings', Settings], help: ['How to play', Help], pause: ['Paused', Pause],
};

function Sheet() {
  const p = a.panel.value;
  const ref = useRef<HTMLDialogElement>(null);
  // Closing takes the dialog out of the page, so hand the focus back by hand.
  useEffect(() => {
    if (!p) return;
    const from = document.activeElement as HTMLElement | null;
    ref.current?.showModal();
    return () => { (from?.isConnected && from !== document.body ? from : document.getElementById('stage'))?.focus({ preventScroll: true }); };
  }, [!p]);
  if (!p) return null;
  const [name, Body] = SHEETS[p];
  const close = () => { a.panel.value = null; };
  return (
    <dialog ref={ref} class="sheet" aria-label={name} onCancel={(e) => { e.preventDefault(); close(); }} onClose={close} onPointerDown={(e) => { if (e.target === ref.current) close(); }}>
      <div class="paper" tabIndex={-1} autofocus>
        <header><h2>{name}</h2><button class="round" aria-label="Close" onClick={close}><Icon name="close" /></button></header>
        <div class="body" data-scroll key={p}><Body /></div>
      </div>
    </dialog>
  );
}

function Toast() {
  const t = a.toast.value;
  return <div class="toasts" role="status">{t && <p key={t.id}>{t.text}</p>}</div>;
}
