import { useEffect, useRef } from 'preact/hooks';
import type { ComponentChildren } from 'preact';
import { useComputed } from '@preact/signals';
import * as a from '../app/session';
import { TUTORIAL } from '../app/tutorial';
import { MISSIONS, daily } from '../core/levels';
import { SHAPE_NAMES } from '../core/topology';
import { readRaw, type RunKind } from '../app/store';
import { sound } from '../audio/sound';
import { Face, Icon, Led, Wordmark, type Mood } from './icons';
import { radioKeys } from './keys';
import { Help, Missions, NewGame, Pause, Settings, Stats } from './panels';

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
  const day = daily(a.today.value);
  const done = a.log.value.dailies[day.day];
  const streak = a.dailyStreak();
  const cleared = Object.keys(a.log.value.stars).length;
  const go = (p: a.Panel) => () => { sound.tick(); a.panel.value = p; };
  const run = a.saved.value;
  const shape = SHAPE_NAMES[day.spec.shape];
  return (
    <main class="title">
      <header>
        <Wordmark />
        <p>3D minesweeper. No guessing.</p>
      </header>
      <nav class="field" aria-label="Play">
        {run && <button class="key lead row3" onClick={() => session.resume()}><Icon name="open" /><span>Continue<small>{describe(run.run)}, {a.formatTime(run.seconds)}</small></span></button>}
        {!taught && <button class={`key ${run ? '' : 'lead'} wide`} onClick={() => session.tutorial()}><Icon name="open" /><span>Learn to play<small>Two minutes</small></span></button>}
        <button class={`key ${run || !taught ? '' : 'lead'} ${taught ? 'wide' : ''}`} onClick={go('new')}><Icon name="flag" /><span>New game</span></button>
        <button class="key" onClick={() => session.daily()}>
          <b class="big n1">{+day.day.slice(-2)}</b>
          <span>Daily<small>{a.dailyWaiting() ? `In progress, ${a.formatTime(a.savedDaily.value!.seconds)}` : done ? `${a.formatTime(done.time)}${streak > 1 ? `, day ${streak}` : ''}` : shape}</small></span>
        </button>
        <button class="key" onClick={go('missions')}><b class="big n2">{cleared || MISSIONS.length}</b><span>Missions<small>{cleared ? `of ${MISSIONS.length} done` : 'to clear'}</small></span></button>
        <button class="key" onClick={go('stats')}><Icon name="chart" /><span>Stats</span></button>
        <button class="key" onClick={go('settings')}><Icon name="dials" /><span>Settings</span></button>
        <button class={`key ${taught ? 'wide' : ''}`} onClick={go('help')}><b class="big n4">?</b><span>How to play</span></button>
        <SoundKey />
      </nav>
    </main>
  );
}

const SoundKey = ({ square }: { square?: boolean }) => {
  const on = a.settings.value.volume > 0;
  return (
    <button class={`key ${square ? 'square right' : ''}`} aria-label={on ? 'Mute' : 'Unmute'} title="Mute (M)" onClick={() => { session.mute(); }}>
      <Icon name={on ? 'sound' : 'mute'} />{!square && <span>{on ? 'Sound on' : 'Sound off'}</span>}
    </button>
  );
};

export function describe(r: RunKind): string {
  switch (r.kind) {
    case 'free': return r.label;
    case 'daily': return 'Daily';
    case 'mission': return `${r.id}. ${MISSIONS[r.id - 1]!.name}`;
    case 'tutorial': return 'First lesson';
  }
}

// ------------------------------------------------------------------ in play

function Hud() {
  const time = useComputed(() => a.formatTime(a.seconds.value));
  const over = a.status.value === 'won' || a.status.value === 'lost';
  const sweep = a.spec.value?.mode === 'sweep';
  const mark = sweep ? 'Defuse' : 'Flag';
  const mood: Mood = a.status.value === 'won' ? 'cool' : a.status.value === 'lost' ? 'dead' : a.tense.value ? 'tense' : 'fine';
  const pick = (t: a.Tool) => () => { a.tool.value = t; sound.tick(); };
  return (
    <>
      <div class="top">
        <div class="left">
          <button class="key square" aria-label="Menu" title="Menu (Esc)" onClick={() => { sound.tick(); a.panel.value = 'pause'; }}><Icon name="menu" /></button>
          <span class="where">{describe(a.run.value)}</span>
        </div>
        <div class="console slab">
          <div class="mines" role="status" aria-label={`${a.minesLeft.value} mines left`}><Led text={String(a.minesLeft.value).padStart(3, a.minesLeft.value < 0 ? ' ' : '0')} /></div>
          <button class="key" aria-label="New board" title="New board (N)" onClick={() => session.again()}><Face mood={mood} /></button>
          <div class="clock" role="timer" aria-label={`Time ${time}`}><Led text={time.value} /></div>
        </div>
        <SoundKey square />
      </div>
      <div class="bar" aria-hidden="true"><i style={{ transform: `scaleX(${a.progress.value})` }} /></div>
      {!over && a.peelMax.value > 0 && !(a.lesson.value && a.lesson.value !== TUTORIAL.lessons.at(-1)) && <DepthGauge />}
      <div class="bottom">
        <Note />
        {over ? <Outcome /> : (
          <div class="dock slab">
            <div class="tools" role="radiogroup" aria-label="Tap action" onKeyDown={radioKeys}>
              <button class="key" data-down={a.tool.value === 'open'} role="radio" aria-checked={a.tool.value === 'open'} tabIndex={a.tool.value === 'open' ? 0 : -1} title="Open (T to switch)" onClick={pick('open')}><Icon name="open" /><span>Open</span></button>
              <button class="key" data-down={a.tool.value === 'mark'} role="radio" aria-checked={a.tool.value === 'mark'} tabIndex={a.tool.value === 'mark' ? 0 : -1} title={`${mark} (T to switch)`} onClick={pick('mark')}><Icon name={sweep ? 'defuse' : 'flag'} /><span>{mark}</span></button>
            </div>
            <button class="key aid" data-down={a.spread.value > 0} aria-pressed={a.spread.value > 0} title="Pull the cubes apart (X)" onClick={() => session.setSpread(a.spread.value ? 0 : 0.7)}><Icon name="spread" /><span>Spread</span></button>
            <button class="key aid" title="Show the next move (H)" onClick={() => session.askHint()}><Icon name="hint" /><span>Hint</span></button>
          </div>
        )}
      </div>
    </>
  );
}

/** Drag down to take layers off. */
function DepthGauge() {
  const track = useRef<HTMLDivElement>(null);
  const max = a.peelMax.value, v = a.peel.value;
  const from = (e: PointerEvent) => {
    const r = track.current!.getBoundingClientRect();
    session.setPeel(((e.clientY - r.top) / r.height) * max);
  };
  return (
    <div class="depth slab" data-on={v > 0}>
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
        {Array.from({ length: max + 1 }, (_, k) => <i key={k} style={{ top: `${(k / max) * 100}%` }} />)}
        <b class="key" style={{ top: `${(v / max) * 100}%` }}>{v || ''}</b>
      </div>
    </div>
  );
}

/** One line of help at a time: a lesson, a hint, or what the lens is doing. */
function Note() {
  const lesson = a.lesson.value, h = a.hint.value;
  if (h) return <section class="note slab hint" key={h.text} aria-live="polite"><p>{h.text}</p><button class="key x" aria-label="Dismiss hint" onClick={() => session.clearHint()}><Icon name="close" /></button></section>;
  if (lesson) {
    const n = TUTORIAL.lessons.indexOf(lesson) + 1;
    return <section class="note slab" key={lesson.title} aria-live="polite"><small>{n} of {TUTORIAL.lessons.length}</small><h2>{lesson.title}</h2><p>{lesson.text(a.pointer.value)}</p></section>;
  }
  if (a.focusing.value) return <button class="key" onClick={() => session.unfocus()}>Show the whole block</button>;
  return null;
}

function Outcome() {
  const r = a.result.value, k = a.run.value;
  if (!r) return null;
  const next = k.kind === 'mission' ? MISSIONS[k.id] : undefined;
  const share = async () => {
    const s = a.spec.value!;
    const text = `Determine, daily ${k.kind === 'daily' ? k.day : ''}\n${SHAPE_NAMES[s.shape]} ${s.dims.join('×')}, ${s.mines} mines\n${r.won ? `Cleared in ${a.formatTime(r.seconds)}${r.assisted ? ' with help' : ''}` : `Blown up at ${Math.round(a.progress.value * 100)}%`}${a.dailyStreak() > 1 ? `, ${a.dailyStreak()} days running` : ''}`;
    try {
      if (navigator.share && a.coarse.value) await navigator.share({ text });
      else { await navigator.clipboard.writeText(text); a.say('Result copied.'); }
    } catch (e) { if ((e as Error).name !== 'AbortError') a.say('Could not copy the result.'); }
  };
  const again = k.kind === 'free' ? 'New board' : k.kind === 'tutorial' ? 'Repeat lesson' : 'Try again';
  return (
    <section class="outcome slab" aria-live="assertive">
      <div class="words">
        <Face mood={r.won ? 'cool' : 'dead'} />
        <div>
        <h2>{r.won ? (k.kind === 'tutorial' ? 'Lesson done' : 'All clear') : r.cause === 'misdefused' ? 'That one was not a mine' : 'You hit a mine'}</h2>
        <p>
          <span role="img" aria-label={a.formatTime(r.seconds)}><Led text={a.formatTime(r.seconds)} /></span>
          {r.won && r.stars > 0 && <Stars n={r.stars} />}
          <span>{r.record ? 'New best time' : r.assisted && r.won ? 'With help, so no record' : r.best !== null ? `Best ${a.formatTime(r.best)}` : r.won ? '' : `${Math.round(a.progress.value * 100)}% cleared`}</span>
          {r.won && k.kind === 'mission' && r.stars < 3 && <span>{r.stars === 1 ? 'Clear it without help for a second flag' : `Under ${a.formatTime(MISSIONS[k.id - 1]!.par)} for a third flag`}</span>}
        </p>
        </div>
      </div>
      <div class="acts">
        {!r.won && !a.revealed.value && <><button onClick={() => session.rewind()}><Icon name="back" />Take it back</button><button onClick={() => session.showMines()}>Show the mines</button></>}
        {r.won && k.kind === 'free' && <button onClick={() => { a.panel.value = 'new'; }}>Change block</button>}
        {k.kind === 'daily' && <button onClick={share}><Icon name="share" />Share</button>}
        {r.won && k.kind === 'tutorial' ? <button class="lead" onClick={() => { a.panel.value = 'new'; }}>New game</button>
          : r.won && next ? <><button onClick={() => session.again()}>{again}</button><button class="lead" onClick={() => session.mission(next.id)}>Next: {next.name}</button></>
          : <button class="lead" onClick={() => session.again()}>{again}</button>}
      </div>
    </section>
  );
}

export const Stars = ({ n }: { n: number }) => (
  <span class="stars" role="img" aria-label={`${n} of 3 flags`}>{[1, 2, 3].map((k) => <i key={k} data-on={k <= n}><Icon name="flag" /></i>)}</span>
);

// ------------------------------------------------------------------ sheets

const SHEETS: Record<Exclude<a.Panel, null>, [string, () => ComponentChildren]> = {
  new: ['New game', NewGame], missions: ['Missions', Missions], stats: ['Stats', Stats],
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
  const [title, Body] = SHEETS[p];
  const name = p === 'pause' && a.result.value ? 'Menu' : title;
  const close = () => { a.panel.value = null; };
  return (
    <dialog ref={ref} class="sheet" aria-label={name} onCancel={(e) => { e.preventDefault(); close(); }} onClose={close} onPointerDown={(e) => { if (e.target === ref.current) close(); }}>
      <div class="paper slab" tabIndex={-1} autofocus>
        <header><h2>{name}</h2><button class="key square" aria-label="Close" onClick={close}><Icon name="close" /></button></header>
        <div class="body" data-scroll key={p}><Body /></div>
      </div>
    </dialog>
  );
}

function Toast() {
  const t = a.toast.value;
  if (a.blind.value) return <div class="toasts" role="status"><p>The graphics were interrupted. One moment.</p></div>;
  return <div class="toasts" role="status">{t && <p key={t.id}>{t.text}{t.undo && <button onClick={t.undo}>Undo</button>}</p>}</div>;
}
