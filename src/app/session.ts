import { computed, effect, signal } from '@preact/signals';
import { sound } from '../audio/sound';
import { FLAGGED, Game, HIDDEN, OPEN, type BoardSpec, type Move } from '../core/game';
import { hint as findHint, type Hint } from '../core/hint';
import { MISSIONS, daily, dayKey, levelSpec, type LevelId } from '../core/levels';
import { freshSeed } from '../core/rng';
import { SHAPE_NAMES, type ShapeId } from '../core/topology';
import type { Stage } from '../render/stage';
import { THEMES, type ThemeId } from '../render/themes';
import { layOut } from './layout';
import { onStorage, readLog, readRun, readSettings, readText, write, type Entry, type LastGame, type RunKind, type SavedRun, type Settings } from './store';
import { TUTORIAL, TUTORIAL_START, tutorialGoal, type Lesson } from './tutorial';

export type Panel = null | 'new' | 'missions' | 'stats' | 'settings' | 'help' | 'pause';
export type Tool = 'open' | 'mark';

export interface Result {
  won: boolean;
  seconds: number;
  best: number | null;
  record: boolean;
  assisted: boolean;
  stars: number;
  cause: 'opened' | 'misdefused' | null;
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
export const log = signal(readLog());
export const themeId = computed<ThemeId>(() => {
  const t = settings.value.theme;
  return t !== 'auto' ? t : prefersDark.value ? 'night' : 'classic';
});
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
export const run = signal<RunKind>({ kind: 'free', key: '', label: '' });
export const hint = signal<Hint | null>(null);
export const result = signal<Result | null>(null);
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

type Slot = 'run' | 'run-daily';
/** Where a game of this kind is kept. The lesson is not kept at all. */
const slotOf = (r: RunKind): Slot | null => (r.kind === 'tutorial' ? null : r.kind === 'daily' ? 'run-daily' : 'run');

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
    effect(() => { stage.setReducedMotion(calm.value); });
    effect(() => stage.setPlainNumbers(settings.value.plainNumbers));
    effect(() => { sound.setVolume(settings.value.volume); });
    document.addEventListener('visibilitychange', () => {
      sound.suspend(document.hidden);
      if (document.hidden) this.persist(true);
    });
    addEventListener('pagehide', () => this.persist(true));
    // Another tab may have finished or saved something.
    onStorage((key) => {
      if (key === 'log') log.value = readLog();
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
    this.load(new Game(s), { kind: 'free', key: 'demo', label: '' }, 0);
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

  private load(game: Game, kind: RunKind, secs: number, hints = 0, rewinds = 0) {
    this.token++;
    clearTimeout(this.resultTimer);
    this.waiting = null;
    clearTimeout(this.shelfTimer);
    this.shelfTimer = 0;
    shelf.value = null;
    if (slotOf(kind)) this.mine = readText(slotOf(kind)!);
    this.game = game;
    this.placing = false;
    this.rewinds = rewinds;
    this.logged = { seconds: 0, cubes: 0 };
    run.value = kind;
    spec.value = game.spec;
    seconds.value = secs;
    hintsUsed.value = hints;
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
    const label = `${level === 'custom' ? s.dims.join('×') : { easy: 'Easy', medium: 'Medium', hard: 'Hard' }[level]} ${SHAPE_NAMES[shape].toLowerCase()}${mode === 'sweep' ? ', defuse' : ''}`;
    this.begin(s, { kind: 'free', key, label });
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
      this.load(g, s.run, s.seconds, s.hints, s.rewinds);
      if (s.logged) this.logged = s.logged;
      this.stage.rig.drift = 0;
      this.stage.rig.resetView();
      screen.value = 'play';
      panel.value = null;
    } catch {
      this.put(slotOf(s.run)!, null);
      say('That game could not be restored.');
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
    else this.persist(true);
  }
  private snapshot(): SavedRun {
    return { run: run.value, game: this.game.save(), seconds: seconds.value, hints: hintsUsed.value, rewinds: this.rewinds, logged: this.logged };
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
    return screen.value === 'play' && !panel.value && !this.placing && !this.game.over && !blind.value;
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
      if (this.game.canChord(i)) return this.commit(this.game.chord(i), i);
      // Clicks meant for a cube land on numbers all the time. That must not move the view.
      return this.stage.focus >= 0 || settings.value.zoomNumbers ? this.isolate(i) : this.ask(i);
    }
    if (this.stage.justBack(i)) return;
    if (viaTool && tool.value === 'mark') return this.secondary(i);
    // Nobody means to open the cube a hint has just called a mine.
    if (s === HIDDEN && hint.value?.kind === 'mine' && hint.value.cells.includes(i)) return this.secondary(i);
    if (s === FLAGGED) { sound.deny(); say('Flagged. Remove the flag to open it.'); return; }
    if (!this.game.placed) return void this.first(i);
    this.commit(this.game.open(i), i);
  }

  /** Right click, two-finger click, hold or F. */
  secondary(i: number) {
    if (!this.canAct || i < 0 || this.offScript(i)) return;
    const g = this.game;
    if (g.state[i] === OPEN) {
      if (g.canMarkAll(i)) return this.commit(g.markAll(i), i);
      return this.stage.focus >= 0 || pointer.value === 'touch' ? this.isolate(i) : this.ask(i);
    }
    if (this.stage.justBack(i)) return;
    if (g.spec.mode === 'sweep' && !g.placed) { say('Open a cube first.'); sound.deny(); return; }
    this.commit(g.mark(i), i);
    if (g.spec.mode === 'classic') this.buzz(12);
  }

  /** The lesson is written for one board, so its first cube has to be the one it points at. */
  private offScript(i: number) {
    const l = lesson.value;
    if (run.value.kind === 'tutorial' && l?.strict && i >= 0 && !hint.value) {
      if (tutorialGoal(l, this.game)?.because.includes(i)) return false;
      sound.deny();
      say(`${pointer.value === 'touch' ? 'Tap' : 'Click'} the highlighted number.`);
      return true;
    }
    if (run.value.kind !== 'tutorial' || this.game.placed || i < 0 || i === TUTORIAL_START) return false;
    sound.deny();
    say(lesson.value?.goal ? 'Start with the glowing cube.' : 'Turn the block first.');
    return true;
  }

  private async first(i: number) {
    this.placing = true;
    const token = this.token;
    this.stage.press(i);
    const slow = setTimeout(() => { if (token === this.token) say('Finding a board you can solve...'); }, 500);
    const l = await layOut(this.game.spec, i);
    clearTimeout(slow);
    if (token !== this.token) return;
    this.placing = false;
    this.stage.press(-1);
    const out = this.game.spec.mines - l.mines.length;
    this.game.place(l.mines, l.proven);
    this.lastTick = performance.now();
    spec.value = this.game.spec;
    if (out) say(`Took out ${out} ${out === 1 ? 'mine' : 'mines'}, so you never have to guess.`);
    this.commit(this.game.open(i), i);
    if (spoken.value) this.tell(i);
  }

  private commit(move: Move, i: number) {
    if (!move.length) return;
    this.ask(-1);
    this.clearHint();
    this.stage.play(move, i);
    this.sync();
    if (this.stage.focus >= 0) {
      const f = this.stage.focus;
      const left = this.game.topo.neighbors[f]!.some((n) => this.game.state[n] === HIDDEN);
      if (!left || !this.game.values[f]) this.unfocus();
    }
    const end = move.at(-1)!;
    if (end.t === 'won') this.finish(true, null);
    else if (end.t === 'boom') this.finish(false, end.cause);
    else { this.persist(); this.teach(); }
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
    if (!this.canAct || i < 0 || this.game.state[i] !== OPEN || !this.game.values[i] || this.offScript(i)) return;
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

  private sync() {
    const g = this.game;
    minesLeft.value = g.status === 'won' ? 0 : g.minesLeft;
    progress.value = g.progress;
    status.value = g.status;
  }

  // ---------------------------------------------------------------- help

  askHint() {
    if (!this.canAct) return;
    if (!this.game.placed) { say('Any cube is safe to start with.'); return; }
    this.unfocus();
    const h = findHint(this.game);
    if (h.kind !== 'none') hintsUsed.value++;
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

  rewind() {
    if (revealed.value || !this.game.rewind()) return;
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
    const at = `Column ${(i % w) + 1}, row ${(Math.floor(i / w) % h) + 1}, layer ${Math.floor(i / (w * h)) + 1}`;
    const closed = g.hiddenAround(i).length;
    const what = g.over ? (g.status === 'won' ? 'All clear' : 'You hit a mine')
      : s === FLAGGED ? 'flagged' : s !== OPEN ? 'closed' : !g.values[i] ? 'empty'
      : `${g.values[i]}, ${closed ? `touches ${closed} closed ${closed === 1 ? 'cube' : 'cubes'}` : 'done'}${g.canChord(i) ? ', ready to open' : ''}`;
    spoken.value = `${what}. ${at}.`;
  }

  /** Give up on a lost board and set off everything that is left. */
  showMines() {
    if (this.game.status !== 'lost' || revealed.value) return;
    revealed.value = true;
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
    const r = run.value, t = seconds.value;
    const assisted = hintsUsed.value > 0 || this.rewinds > 0;
    lesson.value = null;
    focusing.value = false;
    spread.value = 0;
    this.stage.hover(-1);
    if (!won) { this.stage.setFocus(-1); this.stage.setSpread(0); }

    // From storage, not memory: another tab may have added to it.
    const l = readLog();
    let best: number | null = null, record = false, stars = 0;
    if (r.kind !== 'tutorial') {
      const key = r.kind === 'free' ? r.key : r.kind === 'daily' ? 'daily' : `mission ${r.id}`;
      const e: Entry = l.entries[key] ?? { played: 0, won: 0, best: null, streak: 0, bestStreak: 0 };
      // A rewound game was already counted when it was lost.
      if (!this.rewinds) e.played++;
      if (won) {
        e.won++;
        if (!assisted) {
          e.streak++;
          e.bestStreak = Math.max(e.bestStreak, e.streak);
          record = e.best === null || t < e.best;
          if (record) e.best = t;
        }
        l.mines += this.game.spec.mines;
      } else e.streak = 0;
      best = e.best;
      l.entries[key] = e;
      const cubes = this.game.topo.cells.length - this.game.spec.mines - this.game.safeRemaining;
      l.seconds += t - this.logged.seconds;
      l.cubes += cubes - this.logged.cubes;
      this.logged = { seconds: t, cubes };
      if (won && r.kind === 'mission') {
        stars = assisted ? 1 : t <= MISSIONS[r.id - 1]!.par ? 3 : 2;
        l.stars[r.id] = Math.max(l.stars[r.id] ?? 0, stars);
      }
      if (won && r.kind === 'daily' && (!l.dailies[r.day] || (!assisted && (!l.dailies[r.day]!.clean || t < l.dailies[r.day]!.time))))
        l.dailies[r.day] = { time: t, clean: !assisted };
      log.value = l;
      write('log', l);
      // Until the player moves on, a loss can be taken back, even after a reload.
      const before = this.game.saveBefore();
      if (before) this.put(slotOf(r)!, { ...this.snapshot(), game: before, rewinds: this.rewinds + 1 });
      else this.forget();
    } else if (won) write('taught', { yes: true });

    const out: Result = { won, seconds: t, best, record: record && !assisted, assisted, stars, cause };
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
    if (screen.value === 'play' && this.game.status === 'playing' && !panel.value && !document.hidden && !blind.value) {
      // A frame gap longer than a second means the page was asleep, not that the player was thinking.
      seconds.value += Math.min(1000, Math.max(0, now - this.lastTick)) / 1000;
    }
    this.lastTick = now;
  }
}
export const session = new Session();

export function dailyStreak(l = log.value): number {
  const d = new Date();
  if (!l.dailies[dayKey(d)]) d.setDate(d.getDate() - 1);
  let n = 0;
  while (l.dailies[dayKey(d)]) { n++; d.setDate(d.getDate() - 1); }
  return n;
}
export const missionUnlocked = (id: number, l = log.value) => id <= Object.keys(l.stars).length + 2;
