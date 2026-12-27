import { useEffect, useRef, useState } from 'preact/hooks';
import { Component, type ComponentChildren } from 'preact';
import { useComputed } from '@preact/signals';
import * as a from '../app/session';
import { TUTORIAL, lessonText } from '../app/tutorial';
import { MISSIONS, daily } from '../core/levels';
import { encode } from '../core/challenge';
import { readRaw, write } from '../app/store';
import { lang, t, type Key } from '../i18n';
import * as day from '../online/daily';
import * as race from '../online/race';
import { sound } from '../audio/sound';
import { Face, Icon, Led, Wordmark, type Mood } from './icons';
import { radioKeys } from './keys';
import { describe, missionName } from './names';
import { Challenge, Daily, Finish, Privacy, Race } from './online';
import { Help, Missions, NewGame, Pause, Settings, Stats } from './panels';

const { session } = a;

/**
 * The last net. If something saved draws the page into a corner, start once without it; the stats stay.
 * If that does not help either, say so rather than show an empty page.
 */
class Net extends Component<{ children: ComponentChildren }, { down: boolean }> {
  override state = { down: false };
  override componentDidCatch(e: unknown) {
    console.error(e);
    let again = true;
    try { again = !!sessionStorage.getItem('determine.net'); sessionStorage.setItem('determine.net', '1'); } catch { /* no storage, so nothing saved to blame */ }
    if (again) return this.setState({ down: true });
    for (const k of ['run', 'run-daily', 'last', 'settings']) write(k, null);
    location.reload();
  }
  override render() {
    if (!this.state.down) return this.props.children;
    return <main class="notice"><Wordmark /><p>{t('broke')}</p><button class="key lead" onClick={() => { try { sessionStorage.removeItem('determine.net'); } catch { /* fine */ } location.reload(); }}>{t('reload')}</button></main>;
  }
}

export const App = () => (
  <Net>
    {a.screen.value === 'title' ? <Title /> : <Hud />}
    <Sheet />
    <Toast />
    <p class="unseen" role="status" aria-live="polite">{a.spoken.value}</p>
  </Net>
);

// ------------------------------------------------------------------ title

function Title() {
  const taught = !!readRaw('taught') || Object.keys(a.log.value.entries).length > 0;
  const today = daily(a.today.value);
  const done = a.log.value.dailies[today.day];
  const streak = a.dailyStreak();
  const cleared = Object.keys(a.log.value.stars).length;
  const go = (p: a.Panel) => () => { sound.tick(); a.panel.value = p; };
  const run = a.saved.value;
  return (
    <main class="title">
      <header>
        <Wordmark />
        <p>{t('tagline')}</p>
      </header>
      <nav class="field" aria-label={t('play')}>
        {run && <button class="key lead row3" onClick={() => session.resume()}><Icon name="open" /><span>{t('continue')}<small>{describe(run.run)}, {a.formatTime(run.seconds)}</small></span></button>}
        {!taught && <button class={`key ${run ? '' : 'lead'} wide`} onClick={() => session.tutorial()}><Icon name="open" /><span>{t('learn')}<small>{t('twoMinutes')}</small></span></button>}
        <button class={`key ${run || !taught ? '' : 'lead'} ${taught ? 'wide' : ''}`} onClick={go('new')}><Icon name="flag" /><span>{t('newGame')}</span></button>
        <button class="key" onClick={go('daily')}>
          <b class="big n1">{+today.day.slice(-2)}</b>
          <span>{t('daily')}<small>{a.dailyWaiting() ? t('inProgress', { time: a.formatTime(a.savedDaily.value!.seconds) }) : done ? (streak > 1 ? t('dayStreak', { time: a.formatTime(done.time), n: streak }) : a.formatTime(done.time)) : t(today.spec.shape)}</small></span>
        </button>
        <button class="key" onClick={go('missions')}><b class="big n2">{cleared || MISSIONS.length}</b><span>{t('missions')}<small>{cleared ? t('ofDone', { n: MISSIONS.length }) : t('toClear')}</small></span></button>
        <button class="key" onClick={go('race')}><Icon name="race" /><span>{t('race')}<small>{t('raceSub')}</small></span></button>
        {taught && <button class="key" onClick={go('stats')}><Icon name="chart" /><span>{t('stats')}</span></button>}
        <button class="key" onClick={go('settings')}><Icon name="dials" /><span>{t('settings')}</span></button>
        <button class="key" onClick={go('help')}><b class="big n4">?</b><span>{t('help')}</span></button>
        <SoundKey />
      </nav>
    </main>
  );
}

const SoundKey = ({ square }: { square?: boolean }) => {
  const on = a.settings.value.volume > 0;
  return (
    <button class={`key ${square ? 'square right' : ''}`} aria-label={t(on ? 'mute' : 'unmute')} title={`${t('mute')} (M)`} onClick={() => { session.mute(); }}>
      <Icon name={on ? 'sound' : 'mute'} />{!square && <span>{t(on ? 'soundOn' : 'soundOff')}</span>}
    </button>
  );
};

// ------------------------------------------------------------------ in play

function Hud() {
  const time = useComputed(() => a.formatTime(a.seconds.value));
  const racing = a.run.value.kind === 'race';
  const over = a.status.value === 'won' || (a.status.value === 'lost' && !racing);
  const sweep = a.spec.value?.mode === 'sweep';
  const mark = t(sweep ? 'defuse' : 'flag');
  const mood: Mood = a.status.value === 'won' ? 'cool' : a.status.value === 'lost' ? 'dead' : a.tense.value ? 'tense' : 'fine';
  const pick = (t: a.Tool) => () => { a.tool.value = t; sound.tick(); };
  return (
    <>
      <div class="top">
        <div class="left">
          <button class="key square" aria-label={t('menu')} title={`${t('menu')} (Esc)`} onClick={() => { sound.tick(); a.panel.value = 'pause'; }}><Icon name="menu" /></button>
          <span class="where">{describe(a.run.value)}</span>
        </div>
        <div class="console slab">
          <div class="mines" role="status" aria-label={t('minesLeft', { n: a.minesLeft.value })}><Led text={String(a.minesLeft.value).padStart(3, a.minesLeft.value < 0 ? ' ' : '0')} /></div>
          <button class="key" aria-label={t('newBoard')} title={`${t('newBoard')} (N)`} onClick={() => session.again()}><Face mood={mood} /></button>
          <div class="clock" role="timer" aria-label={t('time', { time: time.value })}><Led text={time.value} /></div>
        </div>
        <SoundKey square />
      </div>
      <div class="bar" aria-hidden="true"><i style={{ transform: `scaleX(${a.progress.value})` }} /></div>
      {racing ? <Rivals /> : <Pace />}
      <div class="bottom">
        <Note />
        {over ? <Outcome /> : (
          <div class="dock slab">
            <div class="tools" role="radiogroup" aria-label={t('tapAction')} onKeyDown={radioKeys}>
              <button class="key" data-down={a.tool.value === 'open'} role="radio" aria-checked={a.tool.value === 'open'} tabIndex={a.tool.value === 'open' ? 0 : -1} title={t('toSwitch', { tool: t('open') })} onClick={pick('open')}><Icon name="open" /><span>{t('open')}</span></button>
              <button class="key" data-down={a.tool.value === 'mark'} role="radio" aria-checked={a.tool.value === 'mark'} tabIndex={a.tool.value === 'mark' ? 0 : -1} title={t('toSwitch', { tool: mark })} onClick={pick('mark')}><Icon name={sweep ? 'defuse' : 'flag'} /><span>{mark}</span></button>
            </div>
            <button class="key aid" data-down={a.spread.value > 0} aria-pressed={a.spread.value > 0} title={t('spreadTip')} onClick={() => session.setSpread(a.spread.value ? 0 : 0.7)}><Icon name="spread" /><span>{t('spread')}</span></button>
            {!a.bare.value && <button class="key aid" title={t('hintTip')} onClick={() => session.askHint()}><Icon name="hint" /><span>{t('hint')}</span></button>}
          </div>
        )}
      </div>
    </>
  );
}

/** How this game compares with the best win on the same kind of block. It only changes when cubes open. */
function Pace() {
  const gap = a.gap.value;
  if (gap === null || !a.settings.value.pace || a.status.value !== 'playing') return null;
  const n = Math.round(Math.abs(gap));
  return <p class="pace" data-behind={gap > 0 && n > 0}>{n ? t(gap < 0 ? 'ahead' : 'behind', { n }) : t('level')}</p>;
}

/** Everybody in the race, and how far along they are. */
function Rivals() {
  const r = race.room.value;
  if (!r) return null;
  return (
    <ol class="rivals">
      {r.players.filter((p) => p.racing).map((p) => (
        <li key={p.id} data-you={p.id === r.you} data-away={!p.here}>
          <span>{p.id === r.you ? t('you') : p.name || t('raceGuest', { n: p.id })}</span>
          <i><b style={{ transform: `scaleX(${p.id === r.you ? a.progress.value : p.progress})` }} /></i>
          <small>{p.ms !== null ? a.formatTime(p.ms / 1000) : p.here ? '' : t('raceOut')}</small>
        </li>
      ))}
    </ol>
  );
}

/** One line of help at a time: a lesson, a hint, or what the lens is doing. */
function Note() {
  const lesson = a.lesson.value, h = a.hint.value;
  if (a.run.value.kind === 'race' && a.penalty.value) return <Penalty />;
  if (a.run.value.kind === 'race' && race.lost.value) return <section class="note slab" aria-live="polite"><p>{t('raceLost')}</p></section>;
  if (h) return <section class="note slab hint" key={h.text} aria-live="polite"><p>{h.text}</p><button class="key x" aria-label={t('dismissHint')} onClick={() => session.clearHint()}><Icon name="close" /></button></section>;
  if (lesson) {
    const n = TUTORIAL.lessons.indexOf(lesson) + 1;
    return <section class="note slab" key={lesson.id} aria-live="polite"><small>{t('stepOf', { n, of: TUTORIAL.lessons.length })}</small><h2>{t(`l${lesson.id}`)}</h2><p>{lessonText(lesson.id, a.pointer.value)}</p></section>;
  }
  if (a.focusing.value) return <button class="key" onClick={() => session.unfocus()}>{t('wholeBlock')}</button>;
  return null;
}

/** The ten seconds a mine costs in a race. */
function Penalty() {
  const [left, setLeft] = useState(10);
  useEffect(() => { const id = setInterval(() => setLeft(Math.max(1, Math.ceil((a.penalty.peek() - Date.now()) / 1000))), 100); return () => clearInterval(id); }, []);
  return <section class="note slab penalty" role="status"><Face mood="dead" /><p>{t('racePenalty')}</p><span aria-hidden="true"><Led text={String(left).padStart(2, '0')} /></span></section>;
}

/** Hand something to the phone's own share sheet, or to the clipboard. */
export async function send(text: string, url?: string) {
  try {
    if (navigator.share && a.coarse.value) await navigator.share({ text, ...(url && { url }) });
    else { await navigator.clipboard.writeText(url ? `${text}\n${url}` : text); a.say(t('copied')); }
  } catch (e) { if ((e as Error).name !== 'AbortError') a.say(t('noCopy')); }
}

function Outcome() {
  const r = a.result.value, k = a.run.value;
  if (!r) return null;
  if (k.kind === 'race') return <Finish seconds={r.seconds} />;
  const next = k.kind === 'mission' ? MISSIONS[k.id] : undefined;
  const cleared = Math.round(a.progress.value * 100);
  const share = () => {
    const s = a.spec.value!, time = a.formatTime(r.seconds), days = a.dailyStreak();
    return send([
      t('shareDaily', { day: k.kind === 'daily' ? k.day : '' }), t('shareBoard', { shape: t(s.shape), dims: s.dims.join('×'), n: s.mines }),
      (r.won ? t(r.assisted ? 'shareHelp' : 'shareWon', { time }) : t('shareLost', { n: cleared })) + (days > 1 ? `, ${t('shareDays', { n: days })}` : ''),
    ].join('\n'));
  };
  // Only a time that was played straight through can be somebody else's target.
  const { origin } = session;
  const duel = r.won && !r.assisted && origin && k.kind !== 'daily' && k.kind !== 'tutorial' ? () => send(
    t('shareChallenge', { time: exact(r.seconds) }),
    `${location.origin}${location.pathname}#beat=${encode({ ...origin, seconds: r.seconds, name: a.settings.value.nick })}`,
  ) : null;
  const again = t(k.kind === 'free' ? 'newBoard' : k.kind === 'tutorial' ? 'repeatLesson' : 'tryAgain');
  const title: Key = r.won ? (k.kind === 'tutorial' ? 'lessonDone' : 'allClear') : r.cause === 'misdefused' ? 'notMine' : 'hitMine';
  const lead = k.kind === 'challenge' && duel;
  return (
    <section class="outcome slab" aria-live="assertive">
      <div class="words">
        <Face mood={r.won ? 'cool' : 'dead'} />
        <div>
        <h2>{t(title)}</h2>
        <p>
          <span role="img" aria-label={a.formatTime(r.seconds)}><Led text={a.formatTime(r.seconds)} /></span>
          {r.won && r.stars > 0 && <Stars n={r.stars} />}
          <span>{r.record ? t('newBest') : r.assisted && r.won ? t('withHelp') : r.best !== null ? t('best', { time: a.formatTime(r.best) }) : r.won ? '' : t('cleared', { n: cleared })}</span>
          {r.won && k.kind === 'mission' && r.stars < 3 && <span>{r.stars === 1 ? t('secondFlag') : t('thirdFlag', { time: a.formatTime(MISSIONS[k.id - 1]!.par) })}</span>}
          {k.kind === 'challenge' && <span>{r.won && !r.assisted ? against(r.seconds, k.seconds) : t('toBeat', { time: exact(k.seconds) })}</span>}
        </p>
        </div>
      </div>
      {r.sums && <dl class="sums">
        <div title={t('fewestTip')}><dt>{t('fewest')}</dt><dd>{r.sums.fewest}</dd></div>
        <div><dt>{t('moves')}</dt><dd>{r.sums.moves}</dd></div>
        <div><dt>{t('thrift')}</dt><dd>{Math.round(r.sums.thrift * 100)}%</dd></div>
        <div><dt>{t('speed')}</dt><dd>{t('perSecond', { n: decimal(r.sums.speed) })}</dd></div>
      </dl>}
      {k.kind === 'daily' && <Ranked k={k} />}
      {a.verdict.value && <p class="verdict">{a.verdict.value.text}</p>}
      {r.unlocked.map((id) => {
        const [what, which] = id.split(':') as ['theme' | 'cubes', Key];
        return <p class="gift" key={id}><Icon name={what === 'theme' ? 'dials' : 'open'} />{t('unlocked', { name: t(which) })}<button onClick={(e) => { a.set(what, which as never); sound.tick(); e.currentTarget.closest('p')!.remove(); }}>{t('wear')}</button></p>;
      })}
      <div class="acts">
        {!r.won && !a.revealed.value && <>
          {!a.bare.value && <button onClick={() => session.rewind()}><Icon name="back" />{t('takeBack')}</button>}
          {k.kind !== 'tutorial' && !a.verdict.value && <button onClick={() => session.couldI()}><Icon name="hint" />{t('couldI')}</button>}
          <button onClick={() => session.showMines()}>{t('showMines')}</button>
        </>}
        {r.won && k.kind === 'free' && <button onClick={() => { a.panel.value = 'new'; }}>{t('changeBlock')}</button>}
        {duel && <button class={lead ? 'lead' : ''} onClick={duel}><Icon name="share" />{t(k.kind === 'challenge' ? 'sendBack' : 'challenge')}</button>}
        {k.kind === 'daily' && <button onClick={share}><Icon name="share" />{t('share')}</button>}
        {r.won && k.kind === 'tutorial' ? <button class="lead" onClick={() => { a.panel.value = 'new'; }}>{t('newGame')}</button>
          : r.won && next ? <><button onClick={() => session.again()}>{again}</button><button class="lead" onClick={() => session.mission(next.id)}>{t('next', { name: missionName(next.id) })}</button></>
          : <button class={lead ? '' : 'lead'} onClick={() => session.again()}>{again}</button>}
      </div>
    </section>
  );
}
const decimal = (n: number) => n.toLocaleString(lang.value, { minimumFractionDigits: 1, maximumFractionDigits: 1 });
/** Duels are often closer than a second. */
export const exact = (s: number) => `${a.formatTime(s)}${decimal(Math.floor((s % 1) * 10) / 10).slice(1)}`;
function against(mine: number, theirs: number) {
  const d = Math.round((theirs - mine) * 10) / 10;
  return d === 0 ? t('tie') : t(d > 0 ? 'youWinBy' : 'theyWinBy', { time: decimal(Math.abs(d)) });
}

/** What the daily did to the leaderboard. */
function Ranked({ k }: { k: { day: string } }) {
  const o = day.outcome.value, b = day.boards.value[k.day];
  if (!o) return null;
  const you = typeof b === 'object' ? b.you : null;
  return (
    <p class="verdict">
      {o === 'busy' ? t('busy') : o === 'ranked' && you && typeof b === 'object' ? t(you.name ? 'ranked' : 'namePlease', { n: you.place, of: b.cleared })
        : t(o === 'spent' ? 'triedOut' : o === 'notFirst' ? 'notFirst' : o === 'notClean' ? 'notClean' : o === 'offline' ? 'notOnline' : 'notCounted')}
      {' '}<button onClick={() => { sound.tick(); a.panel.value = 'daily'; }}>{t('seeBoard')}</button>
    </p>
  );
}

export const Stars = ({ n }: { n: number }) => (
  <span class="stars" role="img" aria-label={t('flagsOf', { n })}>{[1, 2, 3].map((k) => <i key={k} data-on={k <= n}><Icon name="flag" /></i>)}</span>
);

// ------------------------------------------------------------------ sheets

const SHEETS: Record<Exclude<a.Panel, null>, [Key, () => ComponentChildren]> = {
  new: ['newGame', NewGame], missions: ['missions', Missions], stats: ['stats', Stats], daily: ['daily', Daily], race: ['race', Race],
  settings: ['settings', Settings], help: ['help', Help], pause: ['paused', Pause], challenge: ['challenged', Challenge], privacy: ['privacy', Privacy],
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
  const name = t(p === 'pause' && a.result.value ? 'menu' : title);
  const close = () => {
    // Leaving the waiting room is leaving the race.
    if (p === 'race' && race.room.value?.phase !== 'run' && a.run.value.kind !== 'race') race.leave();
    a.panel.value = null;
  };
  return (
    <dialog ref={ref} class="sheet" aria-label={name} onCancel={(e) => { e.preventDefault(); close(); }} onClose={close} onPointerDown={(e) => { if (e.target === ref.current) close(); }}>
      <div class="paper slab" tabIndex={-1} autofocus>
        <header><h2>{name}</h2><button class="key square" aria-label={t('close')} onClick={close}><Icon name="close" /></button></header>
        <div class="body" data-scroll key={p}><Body /></div>
      </div>
    </dialog>
  );
}

function Toast() {
  const note = a.toast.value;
  if (a.blind.value) return <div class="toasts" role="status"><p>{t('noGraphics')}</p></div>;
  const s = a.shelf.value;
  return (
    <div class="toasts" role="status">
      {s && <p key="shelf">{t('replaced', { name: describe(s.run), time: a.formatTime(s.seconds) })}<button onClick={() => session.unshelve()}>{t('undo')}</button></p>}
      {note && <p key={note.id}>{note.text}</p>}
    </div>
  );
}
