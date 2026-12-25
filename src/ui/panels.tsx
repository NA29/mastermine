import { useRef, useState } from 'preact/hooks';
import type { ComponentChildren } from 'preact';
import * as a from '../app/session';
import { EMPTY_LOG, readRaw, write, type LastDive, type Settings as S } from '../app/store';
import { sound } from '../audio/sound';
import type { Mode } from '../core/game';
import { LEVELS, STOPS, ZONES, dayKey, levelSpec, type LevelId } from '../core/levels';
import { SHAPES, SHAPE_NAMES, topology, type ShapeId } from '../core/topology';
import { THEMES, type ThemeId } from '../render/themes';
import { Stars } from './App';
import { Icon } from './icons';
import { radioKeys } from './keys';
import { Thumb } from './Thumb';

const { session } = a;

function Choice<T extends string>({ label, value, options, onPick }: { label: string; value: T; options: readonly (readonly [T, string])[]; onPick: (v: T) => void }) {
  return (
    <div class="choice" role="radiogroup" aria-label={label} onKeyDown={radioKeys}>
      {options.map(([v, text]) => <button type="button" key={v} role="radio" aria-checked={v === value} tabIndex={v === value ? 0 : -1} onClick={() => { sound.tick(); onPick(v); }}>{text}</button>)}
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

// ------------------------------------------------------------------ free dive

export function Dive() {
  const [last] = useState(() => readRaw<LastDive>('dive'));
  const [level, setLevel] = useState<LevelId | 'custom'>(last && (last.level in LEVELS || last.level === 'custom') ? last.level as LevelId : 'easy');
  const [shape, setShape] = useState<ShapeId>(SHAPES.find((s) => s === last?.shape) ?? 'block');
  const [mode, setMode] = useState<Mode>(last?.mode === 'sweep' ? 'sweep' : 'classic');
  const [dims, setDims] = useState<[number, number, number]>(last?.level === 'custom' && last.dims?.every((d) => d >= 3 && d <= 12) ? last.dims : [6, 6, 6]);
  const [wanted, setMines] = useState(last?.level === 'custom' ? last.mines : 22);

  const spec = level === 'custom' ? null : levelSpec(level, shape, mode, 0, true);
  const cells = topology(shape, spec?.dims ?? dims).cells.length;
  const cap = Math.max(1, Math.floor(cells * 0.25));
  const mines = spec?.mines ?? Math.min(wanted, cap);
  const best = level === 'custom' ? null : a.log.value.entries[`${level} ${shape} ${mode}`]?.best;
  const start = () => session.free(level, shape, mode, { dims, mines });
  return (
    <form class="dive" onSubmit={(e) => { e.preventDefault(); start(); }}>
      <Choice label="Rules" value={mode} options={[['classic', 'Classic'], ['sweep', 'Sweep']]} onPick={setMode} />
      <p class="say">{mode === 'classic' ? 'Open every cube that is not a mine. Flag the ones that are.' : 'Defuse mines instead of flagging them. Numbers drop and the block melts away. Defuse a safe cube and you lose.'}</p>
      <Choice label="Size" value={level} options={[['easy', 'Easy'], ['medium', 'Medium'], ['hard', 'Hard'], ['custom', 'Custom']]} onPick={setLevel} />
      {level === 'custom' && (
        <div class="custom">
          {(['Width', 'Height', 'Depth'] as const).map((n, k) => <Slider key={n} label={n} min={3} max={12} value={dims[k]!} onInput={(v) => setDims(dims.map((d, j) => (j === k ? v : d)) as typeof dims)} />)}
          <Slider label="Mines" min={1} max={cap} value={mines} onInput={setMines} />
        </div>
      )}
      <div class="shapes" role="radiogroup" aria-label="Shape" onKeyDown={radioKeys}>
        {SHAPES.map((s) => (
          <button type="button" key={s} role="radio" aria-checked={s === shape} tabIndex={s === shape ? 0 : -1} onClick={() => { sound.tick(); setShape(s); }}><Thumb shape={s} dims={[8, 8, 8]} /><span>{SHAPE_NAMES[s]}</span></button>
        ))}
      </div>
      <div class="launch">
        <p><b>{cells}</b> cubes, <b>{mines}</b> mines{best != null ? <>, best <b>{a.formatTime(best)}</b></> : ''}</p>
        <button type="submit" class="lead">Dive</button>
      </div>
    </form>
  );
}

// ------------------------------------------------------------------ expedition

export function Expedition() {
  const { stars } = a.log.value;
  const total = Object.values(stars).reduce((x, y) => x + y, 0);
  return (
    <div class="expedition">
      <p class="say">Clear a stop to go deeper. Earn a second star without hints or take-backs, a third by beating the clock. <b>{total}</b> of {STOPS.length * 3} stars.</p>
      {ZONES.map((z, k) => (
        <section key={z.id} style={{ '--deep': k }}>
          <h3>{z.name}<small>{z.depth}</small></h3>
          <ol>
            {STOPS.filter((s) => s.zone === z.id).map((s) => {
              const open = a.stopUnlocked(s.id);
              return (
                <li key={s.id}>
                  <button disabled={!open} onClick={() => session.stop(s.id)}>
                    <Thumb shape={s.spec.shape} dims={s.spec.dims} />
                    <span class="name">{s.name}</span>
                    <span class="meta">{s.spec.mines} mines{s.spec.mode === 'sweep' ? ', sweep' : ''}</span>
                    {open ? <Stars n={stars[s.id] ?? 0} /> : <Icon name="lock" />}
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

// ------------------------------------------------------------------ logbook

export function Logbook() {
  const l = a.log.value;
  const [sure, setSure] = useState(false);
  const rows = Object.entries(l.entries).filter(([k]) => /^(easy|medium|hard) /.test(k)).map(([k, e]) => {
    const [level, shape, mode] = k.split(' ') as [LevelId, ShapeId, Mode];
    return { k, e, level, name: `${LEVELS[level].name} ${(SHAPE_NAMES[shape] ?? shape).toLowerCase()}${mode === 'sweep' ? ', sweep' : ''}` };
  }).sort((x, y) => Object.keys(LEVELS).indexOf(x.level) - Object.keys(LEVELS).indexOf(y.level) || y.e.played - x.e.played);
  const all = Object.values(l.entries);
  const played = all.reduce((n, e) => n + e.played, 0), won = all.reduce((n, e) => n + e.won, 0);
  const days = Array.from({ length: 28 }, (_, k) => { const d = new Date(); d.setDate(d.getDate() - 27 + k); return dayKey(d); });
  if (!played) return <div class="empty"><p>Nothing here yet. Finish a dive and it will be written down.</p><button class="lead" onClick={() => { a.panel.value = 'dive'; }}>Pick a dive</button></div>;
  return (
    <div class="logbook">
      <dl>
        <div><dt>Dives</dt><dd>{played}</dd></div>
        <div><dt>Won</dt><dd>{Math.round((won / played) * 100)}%</dd></div>
        <div><dt>Time under</dt><dd>{a.formatTime(l.seconds)}</dd></div>
        <div><dt>Cubes opened</dt><dd>{l.cubes.toLocaleString('en')}</dd></div>
      </dl>
      {rows.length > 0 && (
        <table>
          <thead><tr><th>Free dive</th><th>Best</th><th>Won</th><th>Best run</th></tr></thead>
          <tbody>{rows.map(({ k, e, name }) => <tr key={k}><th>{name}</th><td>{e.best === null ? 'none' : a.formatTime(e.best)}</td><td>{e.won} of {e.played}</td><td>{e.bestStreak}</td></tr>)}</tbody>
        </table>
      )}
      <h3>Daily dives<small>last four weeks</small></h3>
      <div class="days">{days.map((d) => <i key={d} data-done={!!l.dailies[d]} data-clean={!!l.dailies[d]?.clean} title={l.dailies[d] ? `${d}: ${a.formatTime(l.dailies[d]!.time)}` : d} />)}</div>
      <button class="quiet" onClick={() => { if (!sure) return setSure(true); a.log.value = structuredClone(EMPTY_LOG); write('log', a.log.value); }}>{sure ? 'Erase everything, for good' : 'Erase logbook'}</button>
    </div>
  );
}

// ------------------------------------------------------------------ settings

const Row = ({ name, about, children }: { name: string; about?: string; children: ComponentChildren }) => <div class="row"><div><b>{name}</b>{about && <small>{about}</small>}</div>{children}</div>;
const Toggle = ({ k, name, about }: { k: { [P in keyof S]: S[P] extends boolean ? P : never }[keyof S]; name: string; about?: string }) => (
  <Row name={name} about={about}><button class="switch" role="switch" aria-checked={a.settings.value[k]} aria-label={name} onClick={() => { a.set(k, !a.settings.value[k]); sound.tick(); }}><i /></button></Row>
);

export function Settings() {
  const s = a.settings.value;
  return (
    <div class="settings">
      <div class="themes" role="radiogroup" aria-label="Theme" onKeyDown={radioKeys}>
        {(['auto', ...Object.keys(THEMES)] as ('auto' | ThemeId)[]).map((t) => {
          const [x, y] = t === 'auto' ? [THEMES.chart, THEMES.night] : [THEMES[t], THEMES[t]];
          return (
            <button key={t} role="radio" aria-checked={s.theme === t} tabIndex={s.theme === t ? 0 : -1} onClick={() => { a.set('theme', t); sound.tick(); }}>
              <svg viewBox="0 0 60 40" aria-hidden="true"><path fill={x.water[1]} d="M0 0h60L0 40z" /><path fill={y.water[1]} d="M60 0v40H0z" /><path fill={x.cube} d="m30 9 11 6-11 6-11-6z" /><path fill={x.cubeShade} d="m19 15 11 6v12l-11-6z" /><path fill={y.flag} d="m41 15-11 6v12l11-6z" /></svg>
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
      <Toggle k="noGuess" name="No guessing" about="Every new board can be solved by logic alone" />
      <Toggle k="plainNumbers" name="Single-colour numbers" about="Tell them apart by shape, not colour" />
      <h3>Sound and motion</h3>
      <Row name="Volume"><Slider hide label="Volume" min={0} max={1} step={0.05} value={s.volume} show={`${Math.round(s.volume * 100)}%`} onInput={(v) => { a.set('volume', v); sound.tick(); }} /></Row>
      <Toggle k="ambience" name="Underwater ambience" />
      {'vibrate' in navigator && a.coarse.value && <Toggle k="haptics" name="Vibration" />}
      <Row name="Motion"><Choice label="Motion" value={s.motion} options={[['auto', 'Auto'], ['full', 'Full'], ['reduced', 'Reduced']]} onPick={(v) => a.set('motion', v)} /></Row>
    </div>
  );
}

// ------------------------------------------------------------------ help

const K = ({ children }: { children: string }) => <kbd>{children}</kbd>;

export function Help() {
  const [dev, setDev] = useState(a.pointer.value);
  const rows: [string, ComponentChildren][] = dev === 'touch' ? [
    ['Turn', 'Drag'], ['Zoom and slide', 'Two fingers'], ['Open', 'Tap'], ['Flag', 'Press and hold, or switch the tool to Flag'],
    ['Look into a number', 'Tap it'], ['Hide layers', 'Drag the Peel gauge down'],
  ] : [
    ['Turn', dev === 'trackpad' ? 'Swipe with two fingers, or drag' : 'Drag'],
    ['Zoom', dev === 'trackpad' ? 'Pinch' : 'Wheel'],
    ['Slide', 'Shift and drag'],
    ['Open', <>Click, or <K>Space</K></>],
    ['Flag', <>{dev === 'trackpad' ? 'Two-finger click' : 'Right-click'}, or <K>F</K></>],
    ['Look into a number', 'Click it'],
    ['Peel layers', <><K>E</K> and <K>Q</K>, or Shift and scroll</>],
    ['Spread', <K>X</K>], ['Hint', <K>H</K>], ['Recentre', <K>C</K>], ['New board', <K>N</K>], ['Mute', <K>M</K>],
    ['Turn with keys', <><K>W</K> <K>A</K> <K>S</K> <K>D</K></>],
    ['Move between cubes', 'Arrow keys, with Shift for nearer and further'],
  ];
  return (
    <div class="help">
      <ul class="rules">
        <li>Some cubes hide mines. Open all the others.</li>
        <li>A number counts the mines touching it, on every side and corner. That can be up to 26 cubes.</li>
        <li>When a number has all its flags, click it to open the rest around it.</li>
        <li>When a number has exactly as many closed cubes as mines, flag it to mark them all at once.</li>
        <li>Numbers fade away once they have nothing left to tell you.</li>
        <li>In Sweep, you defuse mines instead. Each one lowers the numbers around it.</li>
      </ul>
      <Choice label="Controls for" value={dev} options={[['trackpad', 'Trackpad'], ['mouse', 'Mouse'], ['touch', 'Touch']]} onPick={setDev} />
      <table class="keys"><tbody>{rows.map(([n, h]) => <tr key={n}><th>{n}</th><td>{h}</td></tr>)}</tbody></table>
      <button class="lead" onClick={() => session.tutorial()}>Play the lesson</button>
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
      <button onClick={go('dive')}>Change dive</button>
      <button onClick={go('settings')}>Settings</button>
      <button onClick={go('help')}>How to play</button>
      <button onClick={() => session.quit()}>Leave to title</button>
    </nav>
  );
}
