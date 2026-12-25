import { useMemo, useRef, useState } from 'preact/hooks';
import type { ComponentChildren } from 'preact';
import * as a from '../app/session';
import { EMPTY_LOG, readLast, write, type Settings as S } from '../app/store';
import { sound } from '../audio/sound';
import type { Mode } from '../core/game';
import { fairCap } from '../core/generator';
import { LEVELS, MISSIONS, ZONES, dayKey, levelSpec, type LevelId } from '../core/levels';
import { SHAPES, SHAPE_NAMES, topology, type ShapeId } from '../core/topology';
import { THEMES, type ThemeId } from '../render/themes';
import { Stars } from './App';
import { Icon } from './icons';
import { radioKeys } from './keys';
import { Thumb } from './Thumb';

const { session } = a;

function Choice<T extends string>({ label, value, options, onPick }: { label: string; value: T; options: readonly (readonly [T, string, string?])[]; onPick: (v: T) => void }) {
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
  const best = level === 'custom' ? null : a.log.value.entries[`${level} ${shape} ${mode}`]?.best;
  // Where every cube touches every other, there is nothing to work out.
  const tiny = cells < 12;
  const start = () => !tiny && session.free(level, shape, mode, { dims, mines });
  return (
    <form class="newgame" onSubmit={(e) => { e.preventDefault(); start(); }}>
      <Choice label="Rules" value={mode} options={[['classic', 'Classic'], ['sweep', 'Defuse']]} onPick={setMode} />
      <p class="say">{mode === 'classic' ? 'Open every cube that is not a mine. Flag the ones that are.' : 'Take the mines out instead of flagging them. Each one you defuse lowers the numbers around it. Defuse a safe cube and it goes off.'}</p>
      <Choice label="Size" value={level} options={[['easy', 'Easy', '5×5×5'], ['medium', 'Medium', '7×7×7'], ['hard', 'Hard', '10×10×10'], ['custom', 'Custom', '4 to 12']]} onPick={setLevel} />
      {level === 'custom' && (
        <div class="custom">
          {(['Width', 'Height', 'Depth'] as const).map((n, k) => <Slider key={n} label={n} min={4} max={12} value={dims[k]!} onInput={(v) => setDims(dims.map((d, j) => (j === k ? v : d)) as typeof dims)} />)}
          <Slider label="Mines" min={1} max={cap} value={mines} onInput={setMines} />
        </div>
      )}
      <div class="shapes" role="radiogroup" aria-label="Shape" onKeyDown={radioKeys}>
        {SHAPES.map((s) => (
          <button type="button" class="key" key={s} role="radio" aria-checked={s === shape} tabIndex={s === shape ? 0 : -1} onClick={() => { sound.tick(); setShape(s); }}><Thumb shape={s} dims={[8, 8, 8]} /><span>{SHAPE_NAMES[s]}</span></button>
        ))}
      </div>
      <div class="launch">
        <p>{tiny ? <>Too small to solve. Make it bigger.</> : <><b>{cells}</b> cubes, <b>{mines}</b> {mines === 1 ? 'mine' : 'mines'}</>}{best != null ? <>, best <b>{a.formatTime(best)}</b></> : ''}</p>
        <button type="submit" class="key lead" disabled={tiny}>Play</button>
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
      <p class="say">One flag for clearing a block, two if you did it without help, three if you were also quick. You have <b>{total}</b> of {MISSIONS.length * 3}.</p>
      {ZONES.map((z) => (
        <section key={z.id}>
          <h3>{z.name}</h3>
          <ol>
            {MISSIONS.filter((s) => s.zone === z.id).map((s) => {
              const open = a.missionUnlocked(s.id);
              return (
                <li key={s.id}>
                  <button class="key" data-open={open} disabled={!open} aria-label={open ? undefined : `${s.id}. Locked`} onClick={() => session.mission(s.id)}>
                    {open ? <>
                      <Thumb shape={s.spec.shape} dims={s.spec.dims} />
                      <span>{s.name}<br /><small>{s.spec.mines} mines{s.spec.mode === 'sweep' ? ', defuse' : ''}</small></span>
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
  const rows = Object.entries(l.entries).filter(([k]) => /^(easy|medium|hard) /.test(k)).map(([k, e]) => {
    const [level, shape, mode] = k.split(' ') as [LevelId, ShapeId, Mode];
    return { k, e, level, name: `${LEVELS[level].name} ${(SHAPE_NAMES[shape] ?? shape).toLowerCase()}${mode === 'sweep' ? ', defuse' : ''}` };
  }).sort((x, y) => Object.keys(LEVELS).indexOf(x.level) - Object.keys(LEVELS).indexOf(y.level) || y.e.played - x.e.played);
  const all = Object.values(l.entries);
  const played = all.reduce((n, e) => n + e.played, 0), won = all.reduce((n, e) => n + e.won, 0);
  const days = Array.from({ length: 28 }, (_, k) => { const d = new Date(); d.setDate(d.getDate() - 27 + k); return dayKey(d); });
  if (!played) return <div class="empty"><p>Nothing yet. Finish a game and it will show up here.</p><button class="key lead" onClick={() => { a.panel.value = 'new'; }}>New game</button></div>;
  return (
    <div class="stats">
      <dl>
        <div><dt>Games</dt><dd>{played}</dd></div>
        <div><dt>Won</dt><dd>{Math.round((won / played) * 100)}%</dd></div>
        <div><dt>Time played</dt><dd>{a.formatTime(l.seconds)}</dd></div>
        <div><dt>Cubes opened</dt><dd>{l.cubes.toLocaleString('en')}</dd></div>
      </dl>
      {rows.length > 0 && (
        <table>
          <thead><tr><th>Block</th><th>Best</th><th>Won</th><th>Best streak</th></tr></thead>
          <tbody>{rows.map(({ k, e, name }) => <tr key={k}><th>{name}</th><td>{e.best === null ? 'none' : a.formatTime(e.best)}</td><td>{e.won} of {e.played}</td><td>{e.bestStreak}</td></tr>)}</tbody>
        </table>
      )}
      <h3>Daily, last four weeks</h3>
      <div class="days">{days.map((d) => <i key={d} data-done={!!l.dailies[d]} data-clean={!!l.dailies[d]?.clean} title={l.dailies[d] ? `${d}: ${a.formatTime(l.dailies[d]!.time)}` : d}>{l.dailies[d] && <Icon name="flag" />}</i>)}</div>
      <button class="quiet" onClick={() => { if (!sure) return setSure(true); a.log.value = structuredClone(EMPTY_LOG); write('log', a.log.value); }}>{sure ? 'Tap again to erase everything' : 'Erase stats'}</button>
    </div>
  );
}

// ------------------------------------------------------------------ settings

const Row = ({ name, about, children }: { name: string; about?: string; children: ComponentChildren }) => <div class="line"><div><b>{name}</b>{about && <small>{about}</small>}</div>{children}</div>;
const Toggle = ({ k, name, about }: { k: { [P in keyof S]: S[P] extends boolean ? P : never }[keyof S]; name: string; about?: string }) => (
  <Row name={name} about={about}><button class="key switch" role="switch" aria-checked={a.settings.value[k]} aria-label={name} onClick={() => { a.set(k, !a.settings.value[k]); sound.tick(); }}><Icon name="flag" /></button></Row>
);

export function Settings() {
  const s = a.settings.value;
  return (
    <div class="settings">
      <div class="themes" role="radiogroup" aria-label="Theme" onKeyDown={radioKeys}>
        {(['auto', ...Object.keys(THEMES)] as ('auto' | ThemeId)[]).map((t) => {
          const [x, y] = t === 'auto' ? [THEMES.classic, THEMES.night] : [THEMES[t], THEMES[t]];
          return (
            <button class="key" key={t} role="radio" aria-checked={s.theme === t} tabIndex={s.theme === t ? 0 : -1} onClick={() => { a.set('theme', t); sound.tick(); }}>
              <svg viewBox="0 0 60 40" aria-hidden="true"><path fill={x.room[1]} d="M0 0h60L0 40z" /><path fill={y.room[1]} d="M60 0v40H0z" /><path fill={x.cube} d="m30 9 11 6-11 6-11-6z" /><path fill={x.cubeShade} d="m19 15 11 6v12l-11-6z" /><path fill={y.flag} d="m41 15-11 6v12l11-6z" /></svg>
              <span>{t === 'auto' ? 'Match device' : THEMES[t].name}</span>
            </button>
          );
        })}
      </div>
      <h3>Controls</h3>
      <Row name="Two-finger swipe or wheel" about="Auto tells a trackpad from a mouse"><Choice label="Scrolling" value={s.scroll} options={[['auto', 'Auto'], ['orbit', 'Turn'], ['zoom', 'Zoom']]} onPick={(v) => a.set('scroll', v)} /></Row>
      <Toggle k="invert" name="Reverse swipe direction" />
      <Row name="Turning speed"><Slider hide label="Turning speed" min={0.4} max={2} step={0.1} value={s.sensitivity} show={`${Math.round(s.sensitivity * 100)}%`} onInput={(v) => a.set('sensitivity', v)} /></Row>
      <h3>Play</h3>
      <Toggle k="noGuess" name="No guessing" about="Only deal boards that logic can solve" />
      <Toggle k="zoomNumbers" name="Zoom in on a clicked number" about={a.pointer.value === 'touch' ? 'Off: a tap lights up what it touches, holding it zooms' : 'Off: a click lights up what it touches, Z zooms'} />
      <Toggle k="plainNumbers" name="Single-colour numbers" about="Tell them apart by shape, not colour" />
      <h3>Sound and motion</h3>
      <Row name="Volume"><Slider hide label="Volume" min={0} max={1} step={0.05} value={s.volume} show={`${Math.round(s.volume * 100)}%`} onInput={(v) => { a.set('volume', v); sound.tick(); }} /></Row>
      {'vibrate' in navigator && a.coarse.value && <Toggle k="haptics" name="Vibration" />}
      <Row name="Effects" about="Less: no shaking, no flying pieces, no waiting"><Choice label="Effects" value={s.motion} options={[['auto', 'Auto'], ['full', 'Full'], ['reduced', 'Less']]} onPick={(v) => a.set('motion', v)} /></Row>
    </div>
  );
}

// ------------------------------------------------------------------ help

const K = ({ children }: { children: string }) => <kbd>{children}</kbd>;

export function Help() {
  const [dev, setDev] = useState(a.pointer.value);
  const rows: [string, ComponentChildren][] = dev === 'touch' ? [
    ['Turn', 'Drag'], ['Zoom and slide', 'Two fingers'], ['Open', 'Tap'], ['Flag', 'Press and hold, or switch the tool to Flag'],
    ['See what a number touches', 'Tap it'], ['Zoom in on a number', 'Press and hold it'],
  ] : [
    ['Turn', dev === 'trackpad' ? 'Swipe with two fingers, or drag' : 'Drag'],
    ['Zoom', dev === 'trackpad' ? 'Pinch' : 'Wheel'],
    ['Slide', 'Shift and drag'],
    ['Open', <>Click, or <K>Space</K></>],
    ['Flag', <>{dev === 'trackpad' ? 'Two-finger click' : 'Right-click'}, or <K>F</K></>],
    ['See what a number touches', 'Point at it'], ['Zoom in on a number', <K>Z</K>],
    ['Spread', <K>X</K>], ['Hint', <K>H</K>], ['Recentre', <K>C</K>], ['New board', <K>N</K>], ['Mute', <K>M</K>],
    ['Turn with keys', <><K>W</K> <K>A</K> <K>S</K> <K>D</K></>],
    ['Move between cubes', 'Arrow keys, with Shift for nearer and further'],
  ];
  return (
    <div class="help">
      <ul class="rules">
        <li><span class="cell cube" /><p>Some cubes hide mines. Open all the others.</p></li>
        <li><span class="cell well n1">1</span><p>A number counts the mines touching it, on every side, edge and corner. A cube has up to 26 neighbours.</p></li>
        <li><span class="cell well n3">3</span><p>{dev === 'touch' ? 'Tap' : 'Click'} a number to light up what it touches. Once it has all its flags, {dev === 'touch' ? 'tap' : 'click'} it to open the rest.</p></li>
        <li><span class="cell cube flagged"><Icon name="flag" /></span><p>If a number has as many closed cubes as mines, flag the number to flag them all.</p></li>
        <li><span class="cell well" /><p>Numbers disappear when they have nothing left to tell you.</p></li>
        <li><span class="cell cube"><Icon name="defuse" /></span><p>In Defuse you remove mines instead of flagging them, and the numbers around them drop.</p></li>
      </ul>
      <button class="key lead" onClick={() => session.tutorial()}>Play the lesson</button>
      <Choice label="Controls for" value={dev} options={[['trackpad', 'Trackpad'], ['mouse', 'Mouse'], ['touch', 'Touch']]} onPick={setDev} />
      <table class="keys"><tbody>{rows.map(([n, h]) => <tr key={n}><th>{n}</th><td>{h}</td></tr>)}</tbody></table>
    </div>
  );
}

// ------------------------------------------------------------------ pause

export function Pause() {
  const go = (p: a.Panel) => () => { sound.tick(); a.panel.value = p; };
  const fixed = a.run.value.kind !== 'free';
  return (
    <nav class="pause">
      <button class="lead" onClick={go(null)}>Resume</button>
      <button onClick={() => session.again()}>{fixed ? 'Start over' : 'New board'}</button>
      <button onClick={go('new')}>Change block</button>
      <button onClick={go('settings')}>Settings</button>
      <button onClick={go('help')}>How to play</button>
      <button onClick={() => session.quit()}>Quit to title</button>
    </nav>
  );
}
