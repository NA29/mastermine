import { useMemo, useRef, useState } from 'preact/hooks';
import type { ComponentChildren } from 'preact';
import * as a from '../app/session';
import { isBlockKey, readLast, type Settings as S } from '../app/store';
import { REWARDS, earned } from '../app/unlocks';
import { sound } from '../audio/sound';
import type { Mode } from '../core/game';
import { fairCap } from '../core/generator';
import { LEVELS, MISSIONS, ZONES, dayKey, levelSpec, type LevelId } from '../core/levels';
import { SHAPES, topology, type ShapeId } from '../core/topology';
import { LANGS, lang, t, type Key, type Lang } from '../i18n';
import * as account from '../online/account';
import { muzzled } from '../online/pulse';
import * as race from '../online/race';
import { CUBES, THEMES, type CubeId, type ThemeId } from '../render/themes';
import { Stars } from './App';
import { Digit, Icon } from './icons';
import { radioKeys } from './keys';
import { keyName, missionName } from './names';
import { Thumb } from './Thumb';

const { session } = a;

export function Choice<T extends string>({ label, value, options, onPick }: { label: string; value: T; options: readonly (readonly [T, string, string?])[]; onPick: (v: T) => void }) {
  return (
    <div class="choice" role="radiogroup" aria-label={label} onKeyDown={radioKeys}>
      {options.map(([v, text, small]) => <button type="button" key={v} role="radio" aria-checked={v === value} tabIndex={v === value ? 0 : -1} onClick={() => { sound.tick(); onPick(v); }}>{text}{small && ' '}{small && <small>{small}</small>}</button>)}
    </div>
  );
}
function Slider({ label, hide, value, min, max, step = 1, show, onInput }: { label: string; hide?: boolean; value: number; min: number; max: number; step?: number; show?: string; onInput: (v: number) => void }) {
  // A swipe that starts on the slider but turns out to scroll the panel must not leave a new value behind.
  const before = useRef(value);
  return (
    <label class="slider">
      {!hide && <span>{label}</span>}
      <input
        type="range" min={min} max={max} step={step} value={value} aria-label={label} aria-valuetext={show}
        style={{ '--at': `${((value - min) / (max - min)) * 100}%` }}
        onPointerDown={() => { before.current = value; }}
        onPointerCancel={() => { if (before.current !== value) onInput(before.current); }}
        onInput={(e) => onInput(+e.currentTarget.value)}
      />
      <output>{show ?? value}</output>
    </label>
  );
}

/** Text with *bold* parts. Whole sentences stay whole for the translators. */
export const Rich = ({ text }: { text: string }) => <>{text.split('*').map((s, k) => (k % 2 ? <b key={k}>{s}</b> : s))}</>;

export const Shapes = ({ value, onPick }: { value: ShapeId; onPick: (s: ShapeId) => void }) => (
  <div class="shapes" role="radiogroup" aria-label={t('shape')} onKeyDown={radioKeys}>
    {SHAPES.map((s) => (
      <button type="button" class="key" key={s} role="radio" aria-checked={s === value} tabIndex={s === value ? 0 : -1} onClick={() => { sound.tick(); onPick(s); }}><Thumb shape={s} dims={[8, 8, 8]} /><span>{t(s)}</span></button>
    ))}
  </div>
);

// ------------------------------------------------------------------ new game

export function NewGame() {
  const [last] = useState(readLast);
  const [level, setLevel] = useState<LevelId | 'custom'>(last && (Object.hasOwn(LEVELS, last.level) || last.level === 'custom') ? last.level as LevelId : 'easy');
  const [shape, setShape] = useState<ShapeId>(SHAPES.find((s) => s === last?.shape) ?? 'block');
  const [mode, setMode] = useState<Mode>(last?.mode === 'sweep' ? 'sweep' : 'classic');
  const [dims, setDims] = useState<[number, number, number]>(last?.level === 'custom' ? last.dims : [6, 6, 6]);
  const [wanted, setMines] = useState(last?.level === 'custom' ? last.mines : 22);

  const spec = level === 'custom' ? null : levelSpec(level, shape, mode, 0, true);
  const topo = topology(shape, spec?.dims ?? dims), cells = topo.cells.length;
  const { noGuess } = a.settings.value;
  const cap = useMemo(() => fairCap(topo, noGuess), [topo, noGuess]);
  const mines = spec?.mines ?? Math.min(wanted, cap);
  const { competitive } = a.settings.value;
  const best = level === 'custom' ? null : a.log.value.entries[`${level} ${shape} ${mode}${competitive ? ' strict' : ''}`]?.best;
  // Where every cube touches every other, there is nothing to work out.
  const tiny = cells < 12;
  const start = () => !tiny && session.free(level, shape, mode, { dims, mines });
  return (
    <form class="newgame" onSubmit={(e) => { e.preventDefault(); start(); }}>
      <Choice label={t('rules')} value={mode} options={[['classic', t('classic')], ['sweep', t('defuseMode')]]} onPick={setMode} />
      <p class="say">{t(mode === 'classic' ? 'rulesClassic' : 'rulesDefuse')}</p>
      <Choice label={t('style')} value={competitive ? 'strict' : 'normal'} options={[['normal', t('normal')], ['strict', t('competitive')]]} onPick={(v) => a.set('competitive', v === 'strict')} />
      <p class="say">{t(competitive ? 'competitiveAbout' : 'normalAbout')}</p>
      <Choice label={t('size')} value={level} options={[['easy', t('easy'), '5×5×5'], ['medium', t('medium'), '7×7×7'], ['hard', t('hard'), '10×10×10'], ['custom', t('custom'), t('customSize')]]} onPick={setLevel} />
      {level === 'custom' && (
        <div class="custom">
          {(['width', 'height', 'depth'] as const).map((n, k) => <Slider key={n} label={t(n)} min={4} max={12} value={dims[k]!} onInput={(v) => setDims(dims.map((d, j) => (j === k ? v : d)) as typeof dims)} />)}
          <Slider label={t('mines')} min={1} max={cap} value={mines} onInput={setMines} />
        </div>
      )}
      <Shapes value={shape} onPick={setShape} />
      <div class="launch">
        <p>{tiny ? t('tiny') : <Rich text={t('cubesMines', { c: cells, m: mines })} />}{best != null && <Rich text={t('bestIs', { time: a.formatTime(best) })} />}</p>
        <button type="submit" class="key lead" disabled={tiny}>{t('play')}</button>
      </div>
    </form>
  );
}

// ------------------------------------------------------------------ missions

export function Missions() {
  const { stars } = a.log.value;
  const total = Object.values(stars).reduce((x, y) => x + y, 0);
  return (
    <div class="missions">
      <p class="say"><Rich text={t('flagsWhy', { n: total, of: MISSIONS.length * 3 })} /></p>
      {ZONES.map((z) => (
        <section key={z}>
          <h3>{t(z)}</h3>
          <ol>
            {MISSIONS.filter((s) => s.zone === z).map((s) => {
              const open = a.missionUnlocked(s.id);
              return (
                <li key={s.id}>
                  <button class="key" data-open={open} disabled={!open} aria-label={open ? undefined : t('locked', { id: s.id })} onClick={() => session.mission(s.id)}>
                    {open ? <>
                      <Thumb shape={s.spec.shape} dims={s.spec.dims} />
                      <span>{missionName(s.id)}<br /><small>{t(s.spec.mode === 'sweep' ? 'nMinesDefuse' : 'nMines', { n: s.spec.mines })}</small></span>
                      <Stars n={stars[s.id] ?? 0} />
                    </> : s.id}
                  </button>
                </li>
              );
            })}
          </ol>
        </section>
      ))}
    </div>
  );
}

// ------------------------------------------------------------------ stats

export function Stats() {
  const l = a.log.value;
  const [sure, setSure] = useState(false);
  const rows = Object.entries(l.entries).filter(([k]) => isBlockKey(k) && !k.startsWith('custom')).map(([k, e]) => ({ k, e, level: k.split(' ')[0] as LevelId }))
    .sort((x, y) => Object.keys(LEVELS).indexOf(x.level) - Object.keys(LEVELS).indexOf(y.level) || y.e.played - x.e.played);
  const all = Object.values(l.entries);
  const played = all.reduce((n, e) => n + e.played, 0), won = all.reduce((n, e) => n + e.won, 0);
  const days = Array.from({ length: 28 }, (_, k) => { const d = new Date(); d.setDate(d.getDate() - 27 + k); return dayKey(d); });
  if (!played) return <div class="empty"><p>{t('noStats')}</p><button class="key lead" onClick={() => { a.panel.value = 'new'; }}>{t('newGame')}</button></div>;
  return (
    <div class="stats">
      <dl>
        <div><dt>{t('games')}</dt><dd>{played}</dd></div>
        <div><dt>{t('won')}</dt><dd>{Math.round((won / played) * 100)}%</dd></div>
        <div><dt>{t('timePlayed')}</dt><dd>{a.formatTime(l.seconds)}</dd></div>
        <div><dt>{t('cubesOpened')}</dt><dd>{l.cubes.toLocaleString(lang.value)}</dd></div>
      </dl>
      {rows.length > 0 && (
        <>
          <div class="wide" data-scroll><table>
            <thead><tr><th>{t('block')}</th><th>{t('bestTime')}</th><th>{t('won')}</th><th>{t('bestStreak')}</th><th>{t('speed')}</th><th>{t('thrift')}</th></tr></thead>
            <tbody>{rows.map(({ k, e }) => (
              <tr key={k}>
                <th>{keyName(k)}</th><td>{e.best === null ? t('none') : a.formatTime(e.best)}</td><td>{t('nOf', { n: e.won, of: e.played })}</td><td>{e.bestStreak}</td>
                <td>{e.speed ? e.speed.toLocaleString(lang.value, { maximumFractionDigits: 1, minimumFractionDigits: 1 }) : ''}</td><td>{e.thrift ? `${Math.round(e.thrift * 100)}%` : ''}</td>
              </tr>
            ))}</tbody>
          </table></div>
          <p class="say">{t('statsNote')}</p>
        </>
      )}
      <h3>{t('fourWeeks')}</h3>
      <div class="days">{days.map((d) => <i key={d} data-done={!!l.dailies[d]} data-clean={!!l.dailies[d]?.clean} title={l.dailies[d] ? `${d}: ${a.formatTime(l.dailies[d]!.time)}` : d}>{l.dailies[d] && <Icon name="flag" />}</i>)}</div>
      <button class="quiet" onClick={() => { if (!sure) return setSure(true); setSure(false); void account.erase(); }}>{t(sure ? 'eraseSure' : 'erase')}</button>
    </div>
  );
}

// ------------------------------------------------------------------ settings

const Row = ({ name, about, children }: { name: string; about?: string; children: ComponentChildren }) => <div class="line"><div><b>{name}</b>{about && <small>{about}</small>}</div>{children}</div>;
const Toggle = ({ k, name, about }: { k: { [P in keyof S]: S[P] extends boolean ? P : never }[keyof S]; name: string; about?: string }) => (
  <Row name={name} about={about}><button class="key switch" role="switch" aria-checked={a.settings.value[k]} aria-label={name} onClick={() => { a.set(k, !a.settings.value[k]); sound.tick(); }}><Icon name="flag" /></button></Row>
);

/** A theme or a material, or what it takes to get it. */
function Style({ id, on, name, onPick, children }: { id: string; on: boolean; name: string; onPick: () => void; children: ComponentChildren }) {
  const l = a.log.value, r = REWARDS.find((x) => x.id === id), have = r?.have(l) ?? 0, open = earned(id, l);
  return (
    <button class="key" role="radio" aria-checked={on} disabled={!open} tabIndex={on ? 0 : -1} onClick={() => { onPick(); sound.tick(); }}>
      {children}
      <span>{!open && <Icon name="lock" />}{name}</span>
      {r && !open && <small>{t(NEEDS[r.id]!, { n: r.need })}{have > 0 && r.need > 1 && `, ${t('uSoFar', { n: have })}`}</small>}
    </button>
  );
}
const NEEDS: Record<string, Key> = { 'cubes:crate': 'uCrate', 'theme:paper': 'uPaper', 'cubes:steel': 'uSteel', 'theme:desert': 'uDesert', 'cubes:ice': 'uIce', 'theme:radar': 'uRadar' };

/* One face of each material, drawn the way the board draws it. */
const FACES: Record<CubeId, ComponentChildren> = {
  keys: <><path fill="#c3c7ca" d="M10 2h40v36H10z" /><path fill="#eceeef" d="M10 2h40l-5 5H15v26l-5 5z" /><path fill="#7d858a" d="M50 38H10l5-5h30V7l5-5z" /></>,
  crate: <><path fill="#a87a3f" d="M10 2h40v36H10z" /><path fill="#6b4a20" d="M17 14h26v1.4H17zM17 24h26v1.4H17z" /><path fill="#c2904f" d="m17 28 21-19h5v3L22 31h-5z" /><path fill="#d3a15d" d="M10 2h40v36H10zm6 6v24h28V8z" fill-rule="evenodd" /><path fill="none" stroke="#6b4a20" d="M16.5 8.5h27v23h-27z" /></>,
  steel: <><path fill="#aeb8bf" d="M10 2h40v36H10z" /><path fill="none" stroke="#6e7a83" d="M13.5 5.5h33v29h-33z" /><path fill="#dfe6ea" stroke="#6e7a83" d="M16 8h3v3h-3zM41 8h3v3h-3zM16 29h3v3h-3zM41 29h3v3h-3z" /></>,
  ice: <><path fill="#8fd0ea" d="M10 2h40v36H10z" /><path fill="#d5f1fb" d="M10 2h40v36H10zm5 5v26h30V7z" fill-rule="evenodd" /><path fill="none" stroke="#f3fcff" stroke-width="1.5" d="m24 7 4 9-5 8 6 9M28 16l9-3" /></>,
};

export function Settings() {
  const s = a.settings.value;
  const go = (p: a.Panel) => () => { sound.tick(); a.panel.value = p; };
  return (
    <div class="settings">
      <div class="themes" role="radiogroup" aria-label={t('theme')} onKeyDown={radioKeys}>
        {(['auto', ...Object.keys(THEMES)] as ('auto' | ThemeId)[]).map((id) => {
          const [x, y] = id === 'auto' ? [THEMES.classic, THEMES.night] : [THEMES[id], THEMES[id]];
          return (
            <Style key={id} id={`theme:${id}`} on={s.theme === id} name={t(id === 'auto' ? 'matchDevice' : id)} onPick={() => a.set('theme', id)}>
              <svg viewBox="0 0 60 40" aria-hidden="true"><path fill={x.room[1]} d="M0 0h60L0 40z" /><path fill={y.room[1]} d="M60 0v40H0z" /><path fill={x.cube} d="m30 9 11 6-11 6-11-6z" /><path fill={x.cubeShade} d="m19 15 11 6v12l-11-6z" /><path fill={y.flag} d="m41 15-11 6v12l11-6z" /></svg>
            </Style>
          );
        })}
      </div>
      <h3>{t('cubes')}</h3>
      <div class="themes" data-n={CUBES.length} role="radiogroup" aria-label={t('cubes')} onKeyDown={radioKeys}>
        {CUBES.map((id) => (
          <Style key={id} id={`cubes:${id}`} on={s.cubes === id} name={t(id)} onPick={() => a.set('cubes', id)}><svg viewBox="0 0 60 40" aria-hidden="true">{FACES[id]}</svg></Style>
        ))}
      </div>
      <h3>{t('controls')}</h3>
      <Row name={t('swipe')} about={t('swipeAbout')}><Choice label={t('swipe')} value={s.scroll} options={[['auto', t('auto')], ['orbit', t('turn')], ['zoom', t('zoom')]]} onPick={(v) => a.set('scroll', v)} /></Row>
      <Toggle k="invert" name={t('reverse')} />
      <Row name={t('turnSpeed')}><Slider hide label={t('turnSpeed')} min={0.4} max={2} step={0.1} value={s.sensitivity} show={`${Math.round(s.sensitivity * 100)}%`} onInput={(v) => a.set('sensitivity', v)} /></Row>
      <h3>{t('play')}</h3>
      <Toggle k="noGuess" name={t('noGuess')} about={t('noGuessAbout')} />
      <Toggle k="plainNumbers" name={t('plain')} about={t('plainAbout')} />
      <Toggle k="pace" name={t('pace')} about={t('paceAbout')} />
      <h3>{t('numberHelp')}</h3>
      <p class="say">{t('numberHelpAbout')}</p>
      <Toggle k="tidy" name={t('tidy')} about={t('tidyAbout')} />
      <Toggle k="highlight" name={t('highlight')} about={t('highlightAbout')} />
      {s.highlight && <Toggle k="zoomNumbers" name={t('zoomNumbers')} about={t(a.pointer.value === 'touch' ? 'zoomTouch' : 'zoomClick')} />}
      <Row name={t('around')} about={t('aroundAbout')}><Choice label={t('around')} value={s.around} options={[['off', t('off')], ['click', t('onClick')], ['flag', t('onFlag')]]} onPick={(v) => a.set('around', v)} /></Row>
      <h3>{t('soundMotion')}</h3>
      <Row name={t('volume')}><Slider hide label={t('volume')} min={0} max={1} step={0.05} value={s.volume} show={`${Math.round(s.volume * 100)}%`} onInput={(v) => { a.set('volume', v); sound.tick(); }} /></Row>
      {'vibrate' in navigator && a.coarse.value && <Toggle k="haptics" name={t('vibration')} />}
      <Row name={t('effects')} about={t('effectsAbout')}><Choice label={t('effects')} value={s.motion} options={[['auto', t('auto')], ['full', t('full')], ['reduced', t('less')]]} onPick={(v) => a.set('motion', v)} /></Row>
      <h3>{t('language')}</h3>
      <Choice label={t('language')} value={s.lang} options={[['auto', t('auto')], ...(Object.entries(LANGS) as [Lang, string][])]} onPick={(v) => a.set('lang', v)} />
      <h3>{t('account')}</h3>
      <Account />
      <h3>{t('data')}</h3>
      {!muzzled && <Toggle k="share" name={t('counts')} about={t('countsAbout')} />}
      <button class="quiet" onClick={go('privacy')}>{t('privacy')}</button>
    </div>
  );
}

function Account() {
  const [sure, setSure] = useState(false);
  const busy = account.working.value, at = account.syncedAt.value;
  if (!account.canPasskey) return <p class="say">{t('noKeys')}</p>;
  if (!account.signedIn.value) return (
    <>
      <p class="say">{t('accountAbout')}</p>
      <div class="acts"><button disabled={busy} onClick={() => void account.create()}>{t('makeKey')}</button><button disabled={busy} onClick={() => void account.enter()}>{t('haveKey')}</button></div>
    </>
  );
  return (
    <>
      <p class="say">{t('signedIn')}{at && ` ${t('syncedAt', { time: new Date(at).toLocaleTimeString(lang.value, { hour: 'numeric', minute: '2-digit' }) })}`}</p>
      <div class="acts"><button onClick={() => void account.signOut()}>{t('signOut')}</button><button onClick={() => { if (!sure) return setSure(true); setSure(false); void account.deleteAccount(); }}>{t(sure ? 'deleteSure' : 'deleteAccount')}</button></div>
    </>
  );
}

// ------------------------------------------------------------------ help

const K = ({ children }: { children: string }) => <kbd>{children}</kbd>;

export function Help() {
  const [dev, setDev] = useState(a.pointer.value);
  const touch = dev === 'touch', { highlight } = a.settings.value;
  const rows: [Key, ComponentChildren][] = touch ? [
    ['turn', t('kDrag')], ['kZoomSlide', t('kTwoFingers')], ['open', t('kTap')], ['flag', t('kHoldFlag')], ...(highlight ? [['kSee', t('kTapIt')], ['kZoomNumber', t('kHoldIt')]] as [Key, string][] : []),
  ] : [
    ['turn', t(dev === 'trackpad' ? 'kSwipe' : 'kDrag')], ['zoom', t(dev === 'trackpad' ? 'kPinch' : 'kWheel')], ['kSlide', t('kShiftDrag')],
    ['open', <>{t('kClickOr')} <K>{t('kSpace')}</K></>], ['flag', <>{t(dev === 'trackpad' ? 'kTwoClickOr' : 'kRightOr')} <K>F</K></>],
    ...(highlight ? [['kSee', t('kPoint')], ['kZoomNumber', <K>Z</K>]] as [Key, ComponentChildren][] : []), ['kBehind', t('kCrack')], ['spread', <K>X</K>], ['hint', <K>H</K>], ['kRecentre', <K>C</K>], ['newBoard', <K>N</K>], ['mute', <K>M</K>],
    ['kTurnKeys', <><K>W</K> <K>A</K> <K>S</K> <K>D</K></>], ['kMove', t('kArrows')],
  ];
  return (
    <div class="help">
      <ul class="rules">
        <li><span class="cell cube" /><p>{t('howRules1')}</p></li>
        <li><span class="cell well n1"><Digit n={1} /></span><p>{t('howRules2')}</p></li>
        <li><span class="cell well n3"><Digit n={3} /></span><p>{t('howRules3')}</p></li>
        <li><span class="cell cube flagged"><Icon name="flag" /></span><p>{t('howRules4')}</p></li>
        <li><span class="cell well" /><p>{t('howRules5')}</p></li>
        <li><span class="cell cube"><Icon name="defuse" /></span><p>{t('howRules6')}</p></li>
      </ul>
      <button class="key lead" onClick={() => session.tutorial()}>{t('playLesson')}</button>
      <Choice label={t('controlsFor')} value={dev} options={[['trackpad', t('trackpad')], ['mouse', t('mouse')], ['touch', t('touch')]]} onPick={setDev} />
      <table class="keys"><tbody>{rows.map(([n, h]) => <tr key={n}><th>{t(n)}</th><td>{h}</td></tr>)}</tbody></table>
    </div>
  );
}

// ------------------------------------------------------------------ pause

export function Pause() {
  const go = (p: a.Panel) => () => { sound.tick(); a.panel.value = p; };
  const { kind } = a.run.value;
  if (kind === 'race') return (
    <nav class="pause">
      <button class="lead" onClick={go(null)}>{t('resume')}</button>
      <button onClick={go('settings')}>{t('settings')}</button>
      <button onClick={go('help')}>{t('help')}</button>
      <button onClick={() => { race.leave(); session.quit(); }}>{t('raceLeave')}</button>
    </nav>
  );
  return (
    <nav class="pause">
      <button class="lead" onClick={go(null)}>{t('resume')}</button>
      <button onClick={() => session.again()}>{t(kind === 'free' ? 'newBoard' : 'startOver')}</button>
      <button onClick={go('new')}>{t('changeBlock')}</button>
      <button onClick={go('settings')}>{t('settings')}</button>
      <button onClick={go('help')}>{t('help')}</button>
      <button onClick={() => session.quit()}>{t('quit')}</button>
    </nav>
  );
}
