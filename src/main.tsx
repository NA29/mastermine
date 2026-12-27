import '@fontsource-variable/archivo/wdth.css';
import './ui/style.css';
import { effect } from '@preact/signals';
import { render } from 'preact';
import { bindInput } from './app/input';
import * as app from './app/session';
import { Stage } from './render/stage';
import { THEMES } from './render/themes';
import { App } from './ui/App';
import { decode } from './core/challenge';
import { t } from './words';
import { outcome, startDaily } from './online/daily';
import { startPulse, stopped } from './online/pulse';
import * as race from './online/race';

const FONT = '"Archivo Variable", "Helvetica Neue", Arial, sans-serif';
const canvas = document.getElementById('stage') as HTMLCanvasElement;
const ring = document.getElementById('hold')!;
const ui = document.getElementById('ui')!;

function unsupported() {
  startPulse();
  stopped('graphics');
  document.body.classList.add('unsupported');
  ui.innerHTML = `<main class="notice"><h1 class="wordmark">mastermine</h1><p>${t('unsupported')}</p></main>`;
}

/** Links to a challenge or a race carry everything after the #, which browsers never send to a server. */
function arrive() {
  const m = /^#(beat|race)=(.+)$/.exec(location.hash);
  if (!m) return;
  // The room stays in the address, so a reload in the middle of a race walks back in.
  if (m[1] === 'race') { app.panel.value = 'race'; race.join(m[2]!); return; }
  history.replaceState(null, '', location.pathname + location.search);
  const c = decode(m[2]!);
  if (!c || c === 'old') return app.say(t(c ? 'oldLink' : 'badLink'));
  app.challenge.value = c;
  app.panel.value = 'challenge';
}

/** The real site over http would keep progress of its own, apart from https. The canonical link knows the real address. */
function secure() {
  const home = document.querySelector<HTMLLinkElement>('link[rel=canonical]')?.href;
  if (location.protocol !== 'http:' || !home?.startsWith(`https://${location.host}/`)) return true;
  location.replace(location.href.replace('http:', 'https:'));
  return false;
}

/* Before anything else, so the page never shows in another theme's colours. Safari colours the strip behind the clock
   like the page's background, other browsers use the meta tag. */
effect(() => {
  const t = THEMES[app.themeId.value], root = document.documentElement;
  root.dataset.theme = t.id;
  root.style.backgroundColor = document.body.style.backgroundColor = t.room[1];
  document.querySelector('meta[name=theme-color]')?.setAttribute('content', t.room[1]);
});

async function boot() {
  if (!secure()) return;
  // Show the title once, in its own letters.
  await Promise.race([document.fonts.load(`700 17px ${FONT}`), new Promise((r) => setTimeout(r, 2500))]).catch(() => {});
  let stage: Stage;
  try { stage = new Stage(canvas); } catch { return unsupported(); }

  const measure = () => {
    const css = getComputedStyle(document.documentElement);
    const px = (n: string) => parseFloat(css.getPropertyValue(n)) || 0;
    let top = px('--pad-top'), bottom = px('--pad-bottom');
    if (app.screen.value === 'title' && innerWidth <= 640) {
      // On a phone the block floats between the name and the menu, wherever those ended up.
      const name = document.querySelector('.title header'), menu = document.querySelector('.title nav');
      if (name && menu) { top = name.getBoundingClientRect().bottom + 6; bottom = innerHeight - menu.getBoundingClientRect().top + 6; }
    }
    else if (app.screen.value === 'play') {
      // Results, and on phones lessons and hints, open below the block. It moves up to stay clear of them.
      const note = document.querySelector(innerWidth <= 640 ? '.note, .outcome' : '.outcome');
      if (note) bottom = innerHeight - note.getBoundingClientRect().top + 4;
    }
    // A phone on its side keeps the lesson beside the block, until the game is over.
    const over = app.screen.value === 'play' && (app.status.value === 'won' || app.status.value === 'lost');
    stage.resize(innerWidth, innerHeight, { top, bottom, left: over ? 0 : Math.min(px('--pad-left'), innerWidth * 0.55) });
  };
  app.session.attach(stage);
  startDaily(); race.startRace(); startPulse();
  effect(() => { document.documentElement.dataset.calm = String(app.calm.value); });
  effect(() => { document.documentElement.dataset.screen = app.screen.value;
    document.documentElement.dataset.dock = String(app.dock.value);
    document.documentElement.dataset.lesson = String(!!app.lesson.value);
    measure();
    setTimeout(measure, 900); // once the menu has slid into place
  });
  effect(() => { void app.lesson.value; void app.hint.value; void app.result.value; void app.revealed.value; void app.status.value; void outcome.value; void race.room.value; requestAnimationFrame(measure); });
  effect(() => { canvas.setAttribute('aria-label', t('boardLabel')); });
  render(<App />, ui);
  measure();
  addEventListener('resize', measure);
  screen.orientation?.addEventListener?.('change', () => setTimeout(measure, 120));

  const input = bindInput(canvas, stage, ring);
  let last = performance.now();
  const loop = (now: number) => {
    requestAnimationFrame(loop);
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    input.frame(dt);
    app.session.tick(now);
    stage.tick(now);
  };
  requestAnimationFrame(loop);
  document.body.classList.add('ready');
  try { sessionStorage.removeItem('mastermine.tries'); } catch { /* fine */ }
  arrive();
  addEventListener('hashchange', arrive);

  // Tests drive the real page, but need to know where cubes are.
  if (new URLSearchParams(location.search).has('test')) Object.assign(window, { mastermine: { stage, app, session: app.session, race } });
  if (import.meta.env.PROD && 'serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('./sw.js').catch(() => {});
}
boot().catch((e: unknown) => { stopped('crash'); throw e; });
