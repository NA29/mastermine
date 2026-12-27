import { useEffect, useState } from 'preact/hooks';
import * as a from '../app/session';
import { sound } from '../audio/sound';
import { cleanName } from '../core/challenge';
import { LEVELS, daily, dayKey, levelSpec } from '../core/levels';
import { topology } from '../core/topology';
import { t } from '../words';
import * as day from '../online/daily';
import * as race from '../online/race';
import { exact, send } from './App';
import { Face, Icon, Led } from './icons';
import { blockName } from './names';
import { Choice, Counts, Rich, Shapes } from './panels';
import { Thumb } from './Thumb';

const { session } = a;

/** The one name a player has, wherever it is asked for. onSave says no by returning a text. */
function Nick({ label, onSave }: { label: string; onSave?: (n: string) => Promise<string | null> }) {
  const [text, setText] = useState(a.settings.value.nick);
  const [no, setNo] = useState('');
  const save = async () => {
    const n = cleanName(text);
    setText(n);
    const bad = await onSave?.(n);
    setNo(bad ?? '');
    if (bad) return;
    a.set('nick', n);
  };
  return (
    <form class="nick" onSubmit={(e) => { e.preventDefault(); (document.activeElement as HTMLElement | null)?.blur(); void save(); }}>
      <label><span>{label}</span>
        <input class="well" value={text} maxLength={16} placeholder={t('nameHint')} autocomplete="nickname" autocapitalize="words" spellcheck={false} enterkeyhint="done" onInput={(e) => setText(e.currentTarget.value)} onBlur={() => { if (!onSave && cleanName(text) !== a.settings.value.nick) void save(); }} />
      </label>
      {onSave && <button class="key" disabled={cleanName(text) === a.settings.value.nick && !no}>{t('save')}</button>}
      {no && <p role="alert">{no}</p>}
    </form>
  );
}

// ------------------------------------------------------------------ the daily

export function Daily() {
  const today = a.today.value;
  const [when, setWhen] = useState<'today' | 'yesterday'>('today');
  const before = new Date(today + 'T12:00');
  before.setDate(before.getDate() - 1);
  const which = when === 'today' ? today : dayKey(before);
  useEffect(() => void day.load(which), [which]);
  const { spec } = daily(today), b = day.boards.value[which], done = a.log.value.dailies[today], streak = a.dailyStreak();
  const waiting = a.dailyWaiting(), mine = day.boards.value[today], tried = typeof mine === 'object' && mine.state !== 'new';
  return (
    <div class="daily">
      <div class="today">
        <Thumb shape={spec.shape} dims={spec.dims} />
        <div>
          <h3>{blockName(spec.dims.join('×'), spec.shape, spec.mode)}</h3>
          <p class="say">{t('dailyIntro')} {done && (streak > 1 ? t('dayStreak', { time: a.formatTime(done.time), n: streak }) : t('best', { time: a.formatTime(done.time) }))}</p>
        </div>
        <button class="key lead" onClick={() => session.daily()}>{waiting ? t('continue') : done || tried ? t('playAgain') : t('play')}</button>
      </div>
      <p class="say">{tried && !waiting ? t('notFirst') : t('dailyRules')}</p>
      <h3>{t('boardToday')}</h3>
      <Choice label={t('boardToday')} value={when} options={[['today', t('todayTab')], ['yesterday', t('yesterday')]]} onPick={setWhen} />
      {b === 'offline' ? <p class="say">{t('offline')} <button class="link" onClick={() => void day.load(which)}>{t('retry')}</button></p>
        : typeof b !== 'object' ? <p class="say" role="status">{t('busy')}</p> : <>
          {b.you && when === 'today' && <Nick label={t('yourName')} onSave={async (n) => { const bad = await day.rename(which, n); return bad ? t(bad === 'name' ? 'nameRefused' : 'offline') : null; }} />}
          <p class="say">{b.cleared ? t('tally', { n: b.tried, m: b.cleared }) : b.tried ? t('tallyNone', { n: b.tried }) : t(when === 'today' ? 'nobody' : 'nobodyThen')}</p>
          {b.rows.length > 0 && <table class="ranks"><tbody>
            {b.rows.map((r, k) => <tr key={k} data-you={r.you}><td>{r.place}</td><th>{r.name || <i>{t('nameless')}</i>}{r.you && <small>{t('you')}</small>}</th><td>{exact(r.ms / 1000)}</td></tr>)}
            {b.you && !b.rows.some((r) => r.you) && <tr data-you="true"><td>{b.you.place}</td><th>{b.you.name || t('you')}</th><td>{exact(b.you.ms / 1000)}</td></tr>}
          </tbody></table>}
        </>}
    </div>
  );
}

// ------------------------------------------------------------------ challenges

export function Challenge() {
  const c = a.challenge.value;
  if (!c) return null;
  const { spec } = c, time = exact(c.seconds);
  return (
    <div class="duel">
      <Thumb shape={spec.shape} dims={spec.dims} />
      <div>
        <h3>{c.name ? t('challengedBy', { name: c.name, time }) : t('challengedAnon', { time })}</h3>
        <p>{blockName(spec.dims.join('×'), spec.shape, spec.mode)}, {t('nMines', { n: spec.mines })}</p>
        <p class="say">{t('challengeRules')}</p>
      </div>
      <div class="acts"><button onClick={() => { a.panel.value = null; }}>{t('notNow')}</button><button class="lead" onClick={() => session.challenge(c)}>{t('play')}</button></div>
    </div>
  );
}

// ------------------------------------------------------------------ races

export function Race() {
  const r = race.room.value, bad = race.trouble.value;
  const [code, setCode] = useState('');
  if (race.count.value) return <div class="count" role="timer"><p>{t('raceStarts')}</p><span aria-label={String(race.count.value)}><Led text={String(race.count.value)} /></span></div>;
  if (!r) return (
    <div class="race">
      <p class="say">{t('raceIntro')}</p>
      {bad && <p class="alarm" role="alert">{t(({ offline: 'offline', slow: 'offline', gone: 'raceGone', full: 'raceFull', started: 'raceStarted' } as const)[bad])}</p>}
      <Nick label={t('raceName')} />
      <button class="key lead" disabled={race.joining.value} onClick={() => { sound.tick(); void race.make(); }}>{race.joining.value ? t('busy') : t('raceMake')}</button>
      <form class="nick" onSubmit={(e) => { e.preventDefault(); race.join(code); }}>
        <label><span>{t('raceCode')}</span><input class="well code" value={code} maxLength={6} autocomplete="off" autocapitalize="characters" spellcheck={false} enterkeyhint="go" onInput={(e) => setCode(e.currentTarget.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))} /></label>
        <button class="key" disabled={code.length !== 6 || race.joining.value}>{t('raceJoin')}</button>
      </form>
    </div>
  );
  const me = race.me(), { block } = r, here = r.players.filter((p) => p.here), alone = here.length < 2;
  const { dims } = LEVELS[block.level], spec = levelSpec(block.level, block.shape, block.mode, 0, true);
  const waiting = here.some((p) => !p.ready && !p.host);
  return (
    <div class="race">
      <div class="invite">
        <p>{t('raceInvite')}</p>
        <b class="code">{r.code}</b>
        <button class="key" onClick={() => void send(t('raceJoinMe'), race.link())}><Icon name="share" />{t('raceCopy')}</button>
      </div>
      <ul class="racers">
        {r.players.map((p) => (
          <li key={p.id}>
            <b>{p.id === r.you ? `${p.name || t('you')}` : p.name || t('raceGuest', { n: p.id })}</b>
            {p.wins > 0 && <small>{t('raceWins', { n: p.wins })}</small>}
            <span data-ready={p.ready || p.host}>{!p.here ? t('raceOut') : r.phase !== 'lobby' ? '' : p.host ? t('raceHosts') : t(p.ready ? 'raceReady' : 'raceNotReady')}</span>
          </li>
        ))}
      </ul>
      {!me?.name && <Nick label={t('raceName')} onSave={async () => { setTimeout(race.rename); return null; }} />}
      {r.phase !== 'lobby' ? <p class="say">{t(r.phase === 'lay' ? 'sayFinding' : 'raceUnderway')}</p> : me?.host ? <>
        <Choice label={t('rules')} value={block.mode} options={[['classic', t('classic')], ['sweep', t('defuseMode')]]} onPick={(mode) => race.set({ ...block, mode })} />
        <Choice label={t('size')} value={block.level} options={[['easy', t('easy'), '5×5×5'], ['medium', t('medium'), '7×7×7'], ['hard', t('hard'), '10×10×10']]} onPick={(level) => race.set({ ...block, level })} />
        <Shapes value={block.shape} onPick={(shape) => race.set({ ...block, shape })} />
        <div class="launch"><p>{alone ? t('raceAlone') : waiting ? t('raceNeed') : <Rich text={t('cubesMines', { c: topology(block.shape, dims).cells.length, m: spec.mines })} />}</p><button class="key lead" disabled={alone || waiting} onClick={() => race.start()}>{t('raceGo')}</button></div>
      </> : <>
        <div class="today"><Thumb shape={block.shape} dims={dims} /><div><h3>{blockName(t(block.level), block.shape, block.mode)}</h3><p class="say">{t('raceHost')}</p></div></div>
        <button class={`key ${me?.ready ? '' : 'lead'}`} aria-pressed={!!me?.ready} onClick={() => { sound.tick(); race.ready(!me?.ready); }}>{t(me?.ready ? 'raceWait' : 'raceReady')}</button>
      </>}
    </div>
  );
}

/** How the race went, for whoever has finished. The others may still be at it. */
export function Finish({ seconds }: { seconds: number }) {
  const r = race.room.value, p = race.place(), me = race.me();
  return (
    <section class="outcome slab" aria-live="assertive">
      <div class="words">
        <Face mood="cool" />
        <div>
          <h2>{p?.place === 1 ? t('raceWon') : p ? t('racePlace', { n: p.place, of: p.of }) : t('allClear')}</h2>
          <p><span role="img" aria-label={a.formatTime(seconds)}><Led text={a.formatTime(seconds)} /></span>
            {r && r.phase !== 'over' ? <span>{t('raceUnderway')}</span> : !!me?.wins && <span>{t('raceWins', { n: me.wins })}</span>}</p>
        </div>
      </div>
      {r && <ol class="podium">{r.players.filter((x) => x.racing).sort((x, y) => (x.ms ?? Infinity) - (y.ms ?? Infinity) || y.progress - x.progress).map((x) => (
        <li key={x.id}><b>{x.id === r.you ? x.name || t('you') : x.name || t('raceGuest', { n: x.id })}</b><span>{x.ms !== null ? exact(x.ms / 1000) : t('cleared', { n: Math.round(x.progress * 100) })}</span></li>
      ))}</ol>}
      <div class="acts">
        <button onClick={() => { race.leave(); session.quit(); }}>{t('raceLeave')}</button>
        <button class="lead" disabled={r?.phase !== 'over'} onClick={() => race.again()}>{t('raceAgain')}</button>
      </div>
    </section>
  );
}

export const Privacy = () => (
  <div class="privacy">
    {(['p1', 'p5', 'p2', 'p3', 'p6'] as const).map((k) => <p key={k}><Rich text={t(k)} /></p>)}
    <Counts />
    <button class="quiet" onClick={() => { a.panel.value = 'settings'; }}>{t('settings')}</button>
  </div>
);
