import { computed, effect, signal } from '@preact/signals';
import { sound } from '../audio/sound';
import type { Challenge } from '../core/challenge';
import { FLAGGED, Game, HIDDEN, OPEN, type BoardSpec } from '../core/game';
import { explain, hint as findHint, type Hint } from '../core/hint';
import { MISSIONS, daily, dayKey, levelSpec, type LevelId } from '../core/levels';
import { ACTS, MAX_STEPS, apply, rating, type Act, type Step } from '../core/replay';
import { freshSeed } from '../core/rng';
import type { ShapeId } from '../core/topology';
import { guess, speak, t, type Lang } from '../i18n';
import type { Stage } from '../render/stage';
import { THEMES, type CubeId, type ThemeId } from '../render/themes';
import { layOut } from './layout';
import { addUp } from './log';
import { EMPTY_LOG, onStorage, readLog, readOthers, readRun, readSettings, readText, write, type Entry, type LastGame, type RunKind, type SavedRun, type Settings } from './store';
import { TUTORIAL, TUTORIAL_START, tutorialGoal, type Lesson } from './tutorial';
import { earned, newly, type RewardId } from './unlocks';

export type Panel = null | 'new' | 'missions' | 'stats' | 'settings' | 'help' | 'pause' | 'daily' | 'challenge' | 'race' | 'privacy';
export type Tool = 'open' | 'mark';

export interface Result {
  won: boolean;
  seconds: number;
  best: number | null;
  record: boolean;
  assisted: boolean;
  stars: number;
  cause: 'opened' | 'misdefused' | null;
  /** Fewest clicks that clear the block, and the moves it took. Null for a loss, or when moves are missing. */
  sums: { fewest: number; moves: number; thrift: number; speed: number } | null;
  unlocked: RewardId[];
}

const matches = (q: string) => {
  const m = matchMedia(q), s = signal(m.matches);
  m.addEventListener('change', () => (s.value = m.matches));
  return s;
};
const prefersDark = matches('(prefers-color-scheme: dark)');
const prefersCalm = matches('(prefers-reduced-motion: reduce)');
export const coarse = matches('(pointer: coarse)');

export const settings = signal<Settings>(readSettings());
/** What was played on this device, and what other devices of the same player have sent. */
export const own = signal(readLog());
export const others = signal(readOthers());
export const log = computed(() => (others.value.length ? addUp([own.value, ...others.value]) : own.value));
export const themeId = computed<ThemeId>(() => {
  const id = settings.value.theme;
  return id !== 'auto' && earned(`theme:${id}`, log.value) ? id : prefersDark.value ? 'night' : 'classic';
});
export const cubeId = computed<CubeId>(() => (earned(`cubes:${settings.value.cubes}`, log.value) ? settings.value.cubes : 'keys'));
export const language = computed<Lang>(() => (settings.value.lang === 'auto' ? guess() : settings.value.lang));
export const calm = computed(() => settings.value.motion === 'reduced' || (settings.value.motion === 'auto' && prefersCalm.value));
export const set = <K extends keyof Settings>(k: K, v: Settings[K]) => {
  settings.value = { ...settings.value, [k]: v };
  write('settings', settings.value);
};

export const screen = signal<'title' | 'play'>('title');
export const panel = signal<Panel>(null);
export const tool = signal<Tool>('open');
export const minesLeft = signal(0);
export const progress = signal(0);
export const seconds = signal(0);
export const status = signal<Game['status']>('ready');
export const spec = signal<BoardSpec | null>(null);
export const run = signal<RunKind>({ kind: 'free', key: '' });
export const hint = signal<Hint | null>(null);
export const result = signal<Result | null>(null);
/** Whether a lost game could have gone otherwise, once the player asks. */
export const verdict = signal<Hint | null>(null);
/** Seconds behind the best win on this kind of block, negative when ahead. Null when there is nothing to compare. */
export const gap = signal<number | null>(null);
/** A challenge that came in through a link and has not been taken up yet. */
export const challenge = signal<Challenge | null>(null);
/** In a race: when the board may be touched again after a mine, by Date.now(). */
export const penalty = signal(0);
/** Same rules for everyone: no help with numbers, and none of them go away. */
export const strict = computed(() => { const r = run.value; return r.kind === 'daily' || r.kind === 'challenge' || r.kind === 'race' || (r.kind === 'free' && r.key.endsWith(' strict')); });
/** No hints and nothing taken back either. In a daily or a challenge those are allowed, at the price of the ranking. */
export const bare = computed(() => run.value.kind === 'race' || (run.value.kind === 'free' && strict.value));
/** What numbers do for the player in this game. The lesson lights them up whatever the settings say. */
export const aids = computed(() => {
  const { highlight, around, tidy } = settings.value;
  if (strict.value) return { light: false, around: 'off', tidy: false } as const;
  return run.value.kind === 'tutorial' ? { light: true, around: 'off', tidy: true } as const : { light: highlight, around, tidy };
});
/** Numbers have helped in this game, so it sets no records. */
export const helped = signal(false);
export const toast = signal<{ text: string; id: number } | null>(null);
/** The unfinished board the current one replaced, for as long as it can still be brought back. */
export const shelf = signal<SavedRun | null>(null);
/** The browser took the graphics away. Nothing may move until they are back. */
export const blind = signal(false);
/** Counts boards, so whatever was going on with the last one can be dropped. */
export const board = signal(0);
export const spread = signal(0);
/** A cube is being held down: the face holds its breath. */
export const tense = signal(false);
export const focusing = signal(false);
/** After a loss the mines stay secret until the player gives up on the board. */
export const revealed = signal(false);
/** What a screen reader is told about the cube under the keyboard cursor. */
export const spoken = signal('');
export const lesson = signal<Lesson | null>(null);
/** Unfinished games. The daily has its own place, so neither can overwrite the other. */
export const saved = signal<SavedRun | null>(readRun('run'));
export const savedDaily = signal<SavedRun | null>(readRun('run-daily'));
/** Today, as a key. A page left open overnight has to notice. */
export const today = signal(dayKey());
export const dailyWaiting = () => { const r = savedDaily.value?.run; return r?.kind === 'daily' && r.day === today.value; };
export const hintsUsed = signal(0);
/** How the player last pointed at something, so instructions use the right words. */
export const pointer = signal<'mouse' | 'trackpad' | 'touch'>(coarse.value ? 'touch' : /Mac/.test(navigator.userAgent) ? 'trackpad' : 'mouse');

let toastId = 0;
export function say(text: string) {
  const id = ++toastId;
  toast.value = { text, id };
  setTimeout(() => { if (toast.value?.id === id) toast.value = null; }, 3200);
}

export const formatTime = (s: number) => {
  const t = Math.floor(s), h = Math.floor(t / 3600), m = Math.floor(t / 60) % 60, x = String(t % 60).padStart(2, '0');
  return h ? `${h}:${String(m).padStart(2, '0')}:${x}` : `${m}:${x}`;
};

/** The name a finished game is counted under. */
export const entryKey = (r: RunKind) => (r.kind === 'free' ? r.key : r.kind === 'mission' ? `mission ${r.id}` : r.kind);

type Slot = 'run' | 'run-daily';
/** Where a game of this kind is kept. Lessons and races are not kept at all. */
const slotOf = (r: RunKind): Slot | null => (r.kind === 'tutorial' || r.kind === 'race' ? null : r.kind === 'daily' ? 'run-daily' : 'run');

/** Owns the current run: turns player intent into rules, and rules into pictures and sound. */
class Session {
  stage!: Stage;
  game!: Game;
  private rewinds = 0;
  /** What a lost and rewound game has already added to the logbook. */
  private logged = { seconds: 0, cubes: 0 };
  private placing = false;
  private token = 0;
  private lastTick = 0;
  private resultTimer = 0;
  private lessonStep = 0;
  private shelfTimer = 0;
  /** Every move since the first cube opened, so a game can be checked, compared and sent to somebody. */
  steps: Step[] | null = [];
  /** When the first cube opened. */
  private began = 0;
  origin: SavedRun['origin'];
  private fewest = 0;
  private pace: number[] = [];
  private bestPace: number[] | undefined;
  private left: number | undefined;
  /** What the online parts want to hear about. */
  readonly on = { step: [] as ((s: Step) => void)[], end: [] as ((r: Result) => void)[], begin: [] as (() => void)[], count: [] as ((what: 'start' | 'won' | 'lost' | 'left' | 'back', tenth: number) => void)[] };
  /** What this tab last put in or took from the current game's slot. Anything else there is another tab's. */
  private mine: string | null = null;

  attach(stage: Stage) {
    this.stage = stage;
    stage.onCue = (c) => {
      const pan = 'i' in c ? (stage.project(c.i).x / innerWidth) * 2 - 1 : 0;
      switch (c.t) {
        case 'open': if (c.wave < 1 || Math.random() < 0.3) sound.open(c.value, c.wave, pan); break;
        case 'flag': sound.flag(c.on, pan); break;
        case 'defuse': sound.defuse(pan); this.buzz(14); break;
        case 'boom': sound.boom(pan); this.buzz([70, 40, 120]); break;
        case 'chain': sound.chain(pan); break;
        case 'home': sound.home(); break;
        case 'photo': sound.shutter(); setTimeout(() => this.reveal(), 450); break;
        case 'cool': sound.cool(c.k, pan); break;
      }
    };
    effect(() => stage.setTheme(THEMES[themeId.value]));
    effect(() => stage.setCubes(cubeId.value));
    effect(() => void speak(language.value));
    effect(() => { stage.setReducedMotion(calm.value); });
    effect(() => stage.setPlainNumbers(settings.value.plainNumbers));
    effect(() => {
      const { light, around, tidy } = aids.value;
      if (!light) this.unfocus();
      stage.setAids(light, light || around !== 'off', tidy);
    });
    // Switched on at any point of a game, however briefly.
    effect(() => { void aids.value; if (this.game) this.noteHelp(); });
    effect(() => { sound.setVolume(settings.value.volume); });
    document.addEventListener('visibilitychange', () => {
      sound.suspend(document.hidden);
      if (document.hidden) this.away();
      else this.back();
    });
    addEventListener('pagehide', () => this.away());
    // Another tab may have finished or saved something.
    onStorage((key) => {
      if (key === 'log') own.value = readLog();
      else if (key === 'others') others.value = readOthers();
      else if (key === 'run') saved.value = readRun('run');
      else if (key === 'run-daily') savedDaily.value = readRun('run-daily');
      else if (key === 'settings') settings.value = readSettings();
    });
    const checkDay = () => { today.value = dayKey(); };
    document.addEventListener('visibilitychange', checkDay);
    setInterval(checkDay, 20_000);
    stage.canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); blind.value = true; });
    stage.canvas.addEventListener('webglcontextrestored', () => { blind.value = false; stage.refresh(); });
    this.demo();
  }

  /** The block on the title screen plays itself, by the same logic the hints use. */
  demo() {
    const s: BoardSpec = { shape: 'block', dims: [5, 5, 5], mines: 11, mode: 'classic', seed: freshSeed(), noGuess: true };
    this.load(new Game(s), { kind: 'free', key: 'demo' }, 0);
    const { cells } = this.game.topo, start = cells[Math.floor(Math.random() * cells.length)]!;
    const token = this.token;
    const later = (ms: number, f: () => void) => setTimeout(() => { if (token === this.token) f(); }, ms);
    const move = () => {
      if (document.hidden || panel.value) return void later(900, move);
      const g = this.game, h = findHint(g), c = h.cells[0];
      if (g.over || c === undefined) return void later(g.over ? 5200 : 0, () => this.demo());
      this.stage.play(h.kind === 'mine' ? g.mark(c) : g.open(c), c);
      later(760, move);
    };
    void layOut(s, start).then((l) => {
      if (token !== this.token) return;
      this.game.place(l.mines, l.proven);
      later(800, () => { this.stage.play(this.game.open(start), start); later(1300, move); });
    });
    if (!calm.value) this.stage.rig.drift = 0.14;
    screen.value = 'title';
  }

  private load(game: Game, kind: RunKind, secs: number, from?: SavedRun) {
    this.token++;
    clearTimeout(this.resultTimer);
    this.waiting = null;
    clearTimeout(this.shelfTimer);
    this.shelfTimer = 0;
    shelf.value = null;
    if (slotOf(kind)) this.mine = readText(slotOf(kind)!);
    this.game = game;
    this.placing = false;
    this.rewinds = from?.rewinds ?? 0;
    this.logged = from?.logged ?? { seconds: 0, cubes: 0 };
    // A game from before moves were recorded can be finished, but not measured.
    this.steps = !from ? [] : from.steps ? [...from.steps] : null;
    this.began = from?.began ?? 0;
    this.origin = from?.origin;
    this.fewest = from?.fewest ?? 0;
    this.pace = [...(from?.pace ?? [])];
    this.bestPace = log.value.entries[entryKey(kind)]?.pace;
    this.left = from?.left;
    gap.value = null;
    penalty.value = 0;
    verdict.value = null;
    run.value = kind;
    spec.value = game.spec;
    seconds.value = secs;
    helped.value = from?.helped ?? false;
    hintsUsed.value = from?.hints ?? 0;
    hint.value = null;
    result.value = null;
    lesson.value = null;
    revealed.value = false;
    spread.value = 0;
    focusing.value = false;
    tool.value = 'open';
    this.stage.setGame(game);
    board.value++;
    this.sync();
  }

  // ---------------------------------------------------------------- starting

  begin(s: BoardSpec, kind: RunKind, start?: number) {
    // A board under way is never lost to a stray key: whatever the new one will replace stays within reach.
    const slot = slotOf(kind);
    this.leave();
    const here = screen.value === 'play' && slotOf(run.value) === slot && this.game.status === 'playing';
    const left = !slot ? null : here ? this.snapshot() : (slot === 'run' ? saved : savedDaily).value;
    toast.value = null;
    this.load(new Game(s), kind, 0);
    for (const f of this.on.begin) f();
    // Yesterday's daily is over. Nobody misses it.
    if (left && (left.run.kind !== 'daily' || left.run.day === today.value)) shelf.value = left;
    screen.value = 'play';
    panel.value = null;
    this.stage.rig.drift = 0;
    this.stage.rig.resetView();
    if (start !== undefined) void this.first(start);
  }

  free(level: LevelId | 'custom', shape: ShapeId, mode: 'classic' | 'sweep', custom?: { dims: [number, number, number]; mines: number }) {
    const seed = freshSeed(), noGuess = settings.value.noGuess;
    const s: BoardSpec = level === 'custom'
      ? { shape, mode, seed, noGuess, dims: custom!.dims, mines: custom!.mines }
      : levelSpec(level, shape, mode, seed, noGuess);
    write('last', { level, shape, mode, dims: s.dims, mines: s.mines } satisfies Record<keyof LastGame, unknown>);
    const key = level === 'custom' ? `custom ${shape} ${s.dims.join('x')} ${s.mines} ${mode}` : `${level} ${shape} ${mode}`;
    this.begin(s, { kind: 'free', key: settings.value.competitive ? `${key} strict` : key });
  }

  mission(id: number) {
    const s = MISSIONS[id - 1];
    if (s) this.begin(s.spec, { kind: 'mission', id });
  }
  daily(fresh = false) {
    if (!fresh && dailyWaiting()) return this.resume(savedDaily.value);
    today.value = dayKey();
    const d = daily(today.value);
    this.begin(d.spec, { kind: 'daily', day: d.day }, d.start);
  }
  /** Somebody's exact board. */
  challenge(c: Challenge) {
    challenge.value = null;
    this.begin(c.spec, { kind: 'challenge', seconds: c.seconds, name: c.name, start: c.start }, c.start);
  }
  /** The board of a race, with the mines the server laid. */
  race(s: BoardSpec, start: number, mines: readonly number[], steps: readonly Step[] = [], began = Date.now()) {
    this.leave();
    const g = new Game(s);
    toast.value = null;
    this.load(g, { kind: 'race' }, 0);
    screen.value = 'play';
    panel.value = null;
    this.stage.rig.drift = 0;
    this.stage.rig.resetView();
    this.origin = { spec: s, start };
    g.place(mines, true);
    this.fewest = rating(g.topo, mines, s.mode);
    this.began = began;
    this.steps = [];
    if (!steps.length) return this.commit('open', start);
    // Coming back to a race under way: catch up without the show.
    for (const [, a, cell] of steps) { apply(g, ACTS[a]!, cell); if (g.status === 'lost') g.rewind(); }
    this.steps = [...steps];
    this.stage.setGame(g);
    this.sync();
  }
  tutorial() {
    this.begin(TUTORIAL.spec, { kind: 'tutorial' });
    this.lessonStep = 0;
    this.teach();
  }

  /** Same settings, new mines. Fixed boards stay the same board. */
  again() {
    const r = run.value;
    if (r.kind === 'daily') this.daily(true);
    else if (r.kind === 'tutorial') this.tutorial();
    else if (r.kind === 'mission') this.mission(r.id);
    else if (r.kind === 'race') say(t('raceBusy'));
    else if (r.kind === 'challenge') this.begin(this.origin?.spec ?? this.game.spec, r, r.start);
    else this.begin({ ...this.game.spec, seed: freshSeed(), noGuess: settings.value.noGuess }, r);
  }

  /** Bring back the board that was replaced, and save it at once. */
  unshelve() {
    const s = shelf.value;
    if (!s) return;
    toast.value = null;
    this.resume(s);
    this.persist();
  }

  resume(s = saved.value) {
    if (!s) return;
    try {
      const g = Game.load(s.game);
      this.load(g, s.run, s.seconds, s);
      this.stage.rig.drift = 0;
      this.stage.rig.resetView();
      screen.value = 'play';
      panel.value = null;
      this.back();
    } catch {
      this.put(slotOf(s.run)!, null);
      say(t('sayBroken'));
    }
  }

  quit() {
    this.leave();
    panel.value = null;
    this.demo();
  }

  // ---------------------------------------------------------------- saving

  private put(slot: Slot, s: SavedRun | null) {
    (slot === 'run' ? saved : savedDaily).value = s;
    write(slot, s);
    this.mine = readText(slot);
  }
  /** Clear a finished game, unless another tab has put a different one in its place. */
  private forget() {
    const slot = slotOf(run.value);
    const there = slot && readRun(slot);
    if (!slot || (there && (there.game.spec.seed !== this.game.spec.seed || there.run.kind !== run.value.kind))) return;
    this.put(slot, null);
  }
  /** Walk away from the current board: an unfinished one is kept, a lost one is given up. */
  private leave() {
    if (screen.value !== 'play') return;
    if (this.game.over) this.forget();
    else this.away();
  }
  /** The player may not return, so the game counts as left from here on. Until they do. */
  private away() {
    if (screen.value === 'play' && this.game.status === 'playing' && this.left === undefined) {
      this.left = Math.floor(progress.value * 10);
      this.count('left', this.left);
    }
    this.persist(true);
  }
  private back() {
    if (screen.value !== 'play' || this.left === undefined) return;
    this.count('back', this.left);
    this.left = undefined;
  }
  private count(what: 'start' | 'won' | 'lost' | 'left' | 'back', tenth = 0) { for (const f of this.on.count) f(what, Math.min(9, tenth)); }
  private snapshot(): SavedRun {
    return { run: run.value, game: this.game.save(), seconds: seconds.value, hints: hintsUsed.value, rewinds: this.rewinds, logged: this.logged, ...(helped.value && { helped: true }),
      ...(this.steps && this.origin && { steps: this.steps, began: this.began, origin: this.origin, fewest: this.fewest, pace: this.pace }), ...(this.left !== undefined && { left: this.left }) };
  }
  /** passive: nothing was played, so do not write over what another tab has saved since. */
  persist(passive = false) {
    const slot = slotOf(run.value), g = this.game;
    if (screen.value !== 'play' || !slot) return;
    if (g.status !== 'playing' && !(g.status === 'ready' && g.minesLeft < g.spec.mines)) return;
    if (passive && readText(slot) !== this.mine) return;
    this.put(slot, this.snapshot());
    // The replaced board is out of its slot now. Offer it a little longer, then let it go.
    if (shelf.value && !this.shelfTimer) this.shelfTimer = window.setTimeout(() => { shelf.value = null; }, 7000);
  }

  // ---------------------------------------------------------------- playing

  get canAct() {
    return screen.value === 'play' && !panel.value && !this.placing && !this.game.over && !blind.value && !penalty.value;
  }

  /** Click, tap or Space. viaTool: obey the chosen tool. */
  primary(i: number, viaTool = true) {
    // Not in the mood for a show: a click brings the result.
    if (this.waiting && !panel.value) return this.reveal();
    if (!this.canAct) return;
    if (this.offScript(i)) return;
    if (i < 0) { this.ask(-1); this.unfocus(); this.clearHint(); return; }
    const s = this.game.state[i]!;
    if (s === OPEN) {
      const { light, around } = aids.value;
      if (around !== 'off' && this.game.canChord(i)) return this.commit('chord', i);
      if (!light) return;
      // Clicks meant for a cube land on numbers all the time. That must not move the view.
      return this.stage.focus >= 0 || settings.value.zoomNumbers ? this.isolate(i) : this.ask(i);
    }
    if (this.stage.justBack(i)) return;
    if (viaTool && tool.value === 'mark') return this.secondary(i);
    // Nobody means to open the cube a hint has just called a mine.
    if (s === HIDDEN && hint.value?.kind === 'mine' && hint.value.cells.includes(i)) return this.secondary(i);
    if (s === FLAGGED) { sound.deny(); say(t('sayFlagged')); return; }
    if (!this.game.placed) return void this.first(i);
    this.commit('open', i);
  }

  /** Right click, two-finger click, hold or F. */
  secondary(i: number) {
    if (!this.canAct || i < 0 || this.offScript(i)) return;
    const g = this.game;
    if (g.state[i] === OPEN) {
      const { light, around } = aids.value;
      if (around !== 'off' && g.canMarkAll(i)) return this.commit('markAll', i);
      if (light) return this.stage.focus >= 0 || pointer.value === 'touch' ? this.isolate(i) : this.ask(i);
      return;
    }
    if (this.stage.justBack(i)) return;
    if (g.spec.mode === 'sweep' && !g.placed) { say(t('sayOpenFirst')); sound.deny(); return; }
    this.commit('mark', i);
    if (g.spec.mode === 'classic') this.buzz(12);
  }

  /** The lesson is written for one board, so its first cube has to be the one it points at. */
  private offScript(i: number) {
    const l = lesson.value;
    if (run.value.kind === 'tutorial' && l?.strict && i >= 0 && !hint.value) {
      if (tutorialGoal(l, this.game)?.because.includes(i)) return false;
      sound.deny();
      say(t(pointer.value === 'touch' ? 'sayTapNumber' : 'sayClickNumber'));
      return true;
    }
    if (run.value.kind !== 'tutorial' || this.game.placed || i < 0 || i === TUTORIAL_START) return false;
    sound.deny();
    say(t(lesson.value?.goal ? 'sayGlowing' : 'sayTurn'));
    return true;
  }

  private async first(i: number) {
    this.placing = true;
    const token = this.token;
    this.stage.press(i);
    const slow = setTimeout(() => { if (token === this.token) say(t('sayFinding')); }, 500);
    this.origin = { spec: this.game.spec, start: i };
    const l = await layOut(this.game.spec, i);
    clearTimeout(slow);
    if (token !== this.token) return;
    this.placing = false;
    this.stage.press(-1);
    const out = this.game.spec.mines - l.mines.length;
    this.game.place(l.mines, l.proven);
    this.fewest = rating(this.game.topo, l.mines, this.game.spec.mode);
    this.began = Date.now();
    this.lastTick = performance.now();
    spec.value = this.game.spec;
    if (out) say(t('sayTookOut', { n: out }));
    this.commit('open', i);
    this.count('start');
    if (spoken.value) this.tell(i);
  }

  /** Moves before the first cube, which can only be flags, count as made at the start. */
  private record(act: Act, cell: number) {
    if (!this.steps) return;
    const last = this.steps.at(-1)?.[0] ?? 0;
    const s: Step = [this.began ? Math.max(last, Date.now() - this.began) : 0, ACTS.indexOf(act), cell];
    this.steps.push(s);
    if (this.steps.length > MAX_STEPS) this.steps = null;
    for (const f of this.on.step) f(s);
  }
  private get moves() { return this.steps?.filter(([, a]) => a < ACTS.indexOf('rewind')).length ?? 0; }

  private commit(act: Act, i: number) {
    let move = apply(this.game, act, i);
    if (!move.length) return;
    this.record(act, i);
    this.ask(-1);
    this.clearHint();
    this.stage.play(move, i);
    if (aids.value.around === 'flag')
      for (const d of this.game.domino(move.flatMap((e) => (e.t === 'flag' && e.on ? [e.i] : [])))) {
        this.record('chord', d.i);
        this.stage.play(d.move, d.i, d.far * 0.09);
        move = d.move;
      }
    this.sync();
    this.keepPace();
    if (this.stage.focus >= 0) {
      const f = this.stage.focus;
      const left = this.game.topo.neighbors[f]!.some((n) => this.game.state[n] === HIDDEN);
      if (!left || !this.game.values[f]) this.unfocus();
    }
    const end = move.at(-1)!;
    if (end.t === 'won') this.finish(true, null);
    else if (end.t === 'boom') { if (run.value.kind === 'race') this.sitOut(); else this.finish(false, end.cause); }
    else { this.persist(); this.teach(); }
  }

  /** Note when each twentieth of the block was reached, and how that compares with the best win. */
  private keepPace() {
    if (!this.game.placed || !this.steps) return;
    const at = Math.min(20, Math.floor(progress.value * 20 + 1e-6));
    if (at <= this.pace.length) return;
    while (this.pace.length < at) this.pace.push(Math.round(seconds.value * 10) / 10);
    if (this.bestPace && at < 20 && !hintsUsed.value && !this.rewinds && !helped.value) gap.value = seconds.value - this.bestPace[at - 1]!;
  }

  /** A mine in a race costs ten seconds. Then the move is taken back and play goes on. */
  private sitOut() {
    const token = this.token;
    penalty.value = Date.now() + 10_000;
    setTimeout(() => {
      if (token !== this.token) return;
      penalty.value = 0;
      this.game.rewind();
      this.stage.recover();
      sound.home();
      this.sync();
    }, 10_000);
  }

  private askTimer = 0;
  private ask(i: number) {
    clearTimeout(this.askTimer);
    this.stage.ask(i);
    if (i < 0) return;
    this.askTimer = window.setTimeout(() => this.stage.ask(-1), 2500);
    sound.tick();
    this.teach(false, i);
  }
  /** Show one number and only what it touches. */
  isolate(i: number) {
    if (!this.canAct || !aids.value.light || i < 0 || this.game.state[i] !== OPEN || !this.game.values[i] || this.offScript(i)) return;
    this.ask(-1);
    if (this.stage.focus === i) return this.unfocus();
    this.stage.setFocus(i);
    focusing.value = true;
    sound.focus(true);
    this.teach();
  }
  unfocus() {
    if (this.stage.focus < 0) return false;
    this.stage.setFocus(-1);
    focusing.value = false;
    sound.focus(false);
    this.teach();
    return true;
  }

  private noteHelp() {
    if (this.game.status !== 'playing' || run.peek().kind === 'tutorial' || !(aids.peek().light || aids.peek().around !== 'off')) return;
    helped.value = true;
    gap.value = null;
  }
  private sync() {
    const g = this.game;
    this.noteHelp();
    minesLeft.value = g.status === 'won' ? 0 : g.minesLeft;
    progress.value = g.progress;
    status.value = g.status;
  }

  // ---------------------------------------------------------------- help

  askHint() {
    if (!this.canAct || bare.value) return;
    if (!this.game.placed) { say(t('sayAnySafe')); return; }
    this.unfocus();
    const h = findHint(this.game);
    if (h.kind !== 'none') { hintsUsed.value++; this.record('hint', -1); gap.value = null; }
    hint.value = h;
    this.stage.setHint(h.cells, h.because, h.kind === 'safe' || h.kind === 'wrong-flag' ? 'safe' : 'danger');
    this.stage.revealHint();
    sound.ping();
  }
  clearHint() {
    if (!hint.value) return false;
    hint.value = null;
    this.stage.setHint([], [], 'plain');
    this.showGoal();
    return true;
  }

  /** After a loss: was there a way to know? Shows the numbers that say so. */
  couldI() {
    const before = this.game.saveBefore();
    if (!before || revealed.value || verdict.value) return;
    const last = this.steps?.at(-1);
    const g = Game.load(before);
    const h = explain(g, this.game.detonated, last && ACTS[last[1]] === 'chord' ? last[2] : -1);
    verdict.value = h;
    if (h.kind === 'none') return;
    this.stage.setHint(h.cells, h.because, h.kind === 'mine' ? 'danger' : 'safe');
    this.stage.revealHint();
    sound.ping();
  }

  rewind() {
    if (revealed.value || bare.value || !this.game.rewind()) return;
    if (verdict.value) { verdict.value = null; this.stage.setHint([], [], 'plain'); }
    this.record('rewind', -1);
    gap.value = null;
    clearTimeout(this.resultTimer);
    this.waiting = null;
    this.rewinds++;
    result.value = null;
    this.stage.recover();
    this.stage.rig.halt();
    sound.home();
    this.sync();
    this.lastTick = performance.now();
    this.persist();
    this.teach();
  }

  /** Describe a cube in words: where it is, and what can be seen of it. */
  tell(i: number) {
    if (i < 0) return;
    const g = this.game, [w, h] = g.topo.dims, s = g.state[i];
    const at = t('spokenAt', { x: (i % w) + 1, y: (Math.floor(i / w) % h) + 1, z: Math.floor(i / (w * h)) + 1 });
    const n = g.hiddenAround(i).length, v = g.values[i]!;
    const what = g.over ? t(g.status === 'won' ? 'allClear' : 'hitMine')
      : s === FLAGGED ? t('spFlagged') : s !== OPEN ? t('spClosed') : !v ? t('spEmpty')
      : (n ? t('spTouches', { v, n }) : t('spDone', { v })) + (aids.value.around !== 'off' && g.canChord(i) ? t('spReady') : '');
    spoken.value = `${what}. ${at}.`;
  }

  /** Give up on a lost board and set off everything that is left. */
  showMines() {
    if (this.game.status !== 'lost' || revealed.value) return;
    revealed.value = true;
    if (verdict.value) this.stage.setHint([], [], 'plain');
    this.forget();
    this.stage.showMines();
  }

  setSpread(s: number) {
    spread.value = Math.max(0, Math.min(1.2, s));
    this.stage.setSpread(spread.value);
  }

  private loud = 0.8;
  mute() {
    const v = settings.value.volume;
    if (v) this.loud = v;
    set('volume', v ? 0 : this.loud);
    sound.tick();
  }

  buzz(p: number | number[]) {
    if (settings.value.haptics && 'vibrate' in navigator) try { navigator.vibrate(p); } catch { /* not allowed */ }
  }

  // ---------------------------------------------------------------- tutorial

  /** Move to the first lesson the player has not met yet. */
  teach(orbited = false, asked = -1) {
    if (run.value.kind !== 'tutorial' || this.game.over) return;
    const steps = TUTORIAL.lessons;
    const cur = steps[this.lessonStep];
    if (cur && lesson.value === cur && cur.done(this.game, asked < 0 ? this.stage.focus : asked, orbited)) this.lessonStep++;
    // Skip lessons the board can no longer show.
    while (steps[this.lessonStep]?.goal && !tutorialGoal(steps[this.lessonStep]!, this.game)) this.lessonStep++;
    const next = steps[this.lessonStep] ?? null;
    if (lesson.value !== next) {
      lesson.value = next;
      this.stage.setHint([], [], 'plain');
      this.showGoal();
    }
  }
  /** Light up what the current lesson is about, unless a hint is showing. */
  private showGoal() {
    const goal = !hint.value && lesson.value && tutorialGoal(lesson.value, this.game);
    if (!goal) return;
    this.stage.setHint(goal.cells, goal.because, goal.tone);
    this.stage.revealHint();
  }

  // ---------------------------------------------------------------- ending

  private finish(won: boolean, cause: Result['cause']) {
    const r = run.value, time = seconds.value;
    const assisted = hintsUsed.value > 0 || this.rewinds > 0 || helped.value;
    lesson.value = null;
    focusing.value = false;
    spread.value = 0;
    this.stage.hover(-1);
    if (!won) { this.stage.setFocus(-1); this.stage.setSpread(0); }

    // From storage, not memory: another tab may have added to it.
    const l = readLog(), before = log.value;
    let best: number | null = null, record = false, stars = 0, unlocked: RewardId[] = [];
    const moves = this.moves, timed = r.kind !== 'challenge' && r.kind !== 'race';
    const sums = won && r.kind !== 'tutorial' && this.steps && this.fewest
      ? { fewest: this.fewest, moves, thrift: this.fewest / Math.max(1, moves), speed: this.fewest / Math.max(1, time) } : null;
    if (r.kind !== 'tutorial') {
      const key = entryKey(r), known = before.entries[key]?.best ?? null;
      const e: Entry = l.entries[key] ?? { played: 0, won: 0, best: null, streak: 0, bestStreak: 0 };
      // A rewound game was already counted when it was lost.
      if (!this.rewinds) e.played++;
      if (won) {
        e.won++;
        if (!assisted) {
          e.streak++;
          e.bestStreak = Math.max(e.bestStreak, e.streak);
          record = timed && (known === null || time < known);
          if (timed && (e.best === null || time < e.best)) { e.best = time; e.pace = this.pace.length === 20 ? this.pace : undefined; }
          if (sums) { e.speed = Math.max(e.speed ?? 0, sums.speed); e.thrift = Math.max(e.thrift ?? 0, sums.thrift); }
        }
        l.mines += this.game.spec.mines;
      } else e.streak = 0;
      e.at = Date.now();
      best = known === null ? e.best : e.best === null ? known : Math.min(known, e.best);
      l.entries[key] = e;
      const cubes = this.game.topo.cells.length - this.game.spec.mines - this.game.safeRemaining;
      l.seconds += time - this.logged.seconds;
      l.cubes += cubes - this.logged.cubes;
      this.logged = { seconds: time, cubes };
      if (won && r.kind === 'mission') {
        stars = assisted ? 1 : time <= MISSIONS[r.id - 1]!.par ? 3 : 2;
        l.stars[r.id] = Math.max(l.stars[r.id] ?? 0, stars);
      }
      if (won && r.kind === 'daily' && (!l.dailies[r.day] || (!assisted && (!l.dailies[r.day]!.clean || time < l.dailies[r.day]!.time))))
        l.dailies[r.day] = { time, clean: !assisted };
      own.value = l;
      write('log', l);
      unlocked = newly(before, log.value);
      // Until the player moves on, a loss can be taken back, even after a reload.
      const undone = bare.value ? null : this.game.saveBefore(), slot = slotOf(r);
      const taken = this.steps && [...this.steps, [this.steps.at(-1)?.[0] ?? 0, ACTS.indexOf('rewind'), -1] as Step];
      if (undone && slot) this.put(slot, { ...this.snapshot(), game: undone, rewinds: this.rewinds + 1, ...(taken && this.origin && { steps: taken }) });
      else this.forget();
    } else if (won) write('taught', { yes: true });

    this.count(won ? 'won' : 'lost', Math.floor(progress.value * 10));
    const out: Result = { won, seconds: time, best, record: record && !assisted, assisted, stars, cause, sums, unlocked };
    for (const f of this.on.end) f(out);
    if (won) setTimeout(() => sound.win(), 500);
    const token = this.token;
    this.waiting = () => { if (token === this.token) result.value = out; };
    // A win waits for the photo. The timer is only there in case the page was asleep for it.
    this.resultTimer = window.setTimeout(() => this.reveal(), won ? 9000 : calm.value ? 500 : 2300);
  }
  private waiting: (() => void) | null = null;
  /** Show how it went, now. */
  private reveal() {
    clearTimeout(this.resultTimer);
    this.waiting?.();
    this.waiting = null;
  }

  /** Runs every frame, before the stage draws. */
  tick(now: number) {
    const racing = run.value.kind === 'race' && this.game.status !== 'won';
    if (screen.value === 'play' && (racing || (this.game.status === 'playing' && !panel.value && !document.hidden && !blind.value))) {
      // The clock of a race never stops, for anyone.
      if (run.value.kind === 'race') { seconds.value = (Date.now() - this.began) / 1000; this.lastTick = now; return; }
      // A frame gap longer than a second means the page was asleep, not that the player was thinking.
      seconds.value += Math.min(1000, Math.max(0, now - this.lastTick)) / 1000;
    }
    this.lastTick = now;
  }
}
export const session = new Session();

/** Forget everything played here. What other devices keep is for the account to clear. */
export function eraseLog() {
  own.value = structuredClone(EMPTY_LOG);
  others.value = [];
  write('log', own.value);
  write('others', null);
}

export function dailyStreak(l = log.value): number {
  const d = new Date();
  if (!l.dailies[dayKey(d)]) d.setDate(d.getDate() - 1);
  let n = 0;
  while (l.dailies[dayKey(d)]) { n++; d.setDate(d.getDate() - 1); }
  return n;
}
export const missionUnlocked = (id: number, l = log.value) => id <= Object.keys(l.stars).length + 2;
