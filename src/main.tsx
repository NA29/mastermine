import '@fontsource-variable/archivo/wdth.css';
import './ui/style.css';
import { effect } from '@preact/signals';
import { render } from 'preact';
import { bindInput } from './app/input';
import * as app from './app/session';
import { Stage } from './render/stage';
import { THEMES } from './render/themes';
import { App } from './ui/App';

const FONT = '"Archivo Variable", "Helvetica Neue", Arial, sans-serif';
const canvas = document.getElementById('stage') as HTMLCanvasElement;
const ring = document.getElementById('hold')!;
const ui = document.getElementById('ui')!;

function unsupported() {
  document.body.classList.add('unsupported');
  ui.innerHTML = '<main class="notice"><h1 class="wordmark">determine</h1><p>This game draws in 3D with WebGL 2, and this browser has it turned off or does not have it. Try a current version of Chrome, Safari, Firefox or Edge, with hardware acceleration on.</p></main>';
}

async function boot() {
  // The numbers on the board are drawn from this font, so it has to be there first.
  await Promise.race([document.fonts.load(`800 78px ${FONT}`, '0123456789'), new Promise((r) => setTimeout(r, 2500))]).catch(() => {});
  let stage: Stage;
  try { stage = new Stage(canvas, FONT); } catch { return unsupported(); }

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
    // The Peel gauge leaves when the game is over, so the block can have its side of the screen back.
    const over = app.screen.value === 'play' && (app.status.value === 'won' || app.status.value === 'lost');
    stage.resize(innerWidth, innerHeight, { top, bottom, left: over ? 0 : Math.min(px('--pad-left'), innerWidth * 0.55) });
  };
  app.session.attach(stage);
  effect(() => {
    const t = THEMES[app.themeId.value];
    document.documentElement.dataset.theme = t.id;
    document.querySelector('meta[name=theme-color]')?.setAttribute('content', t.room[1]);
  });
  effect(() => { document.documentElement.dataset.calm = String(app.calm.value); });
  effect(() => { document.documentElement.dataset.screen = app.screen.value;
    document.documentElement.dataset.lesson = String(!!app.lesson.value);
    measure();
    setTimeout(measure, 900); // once the menu has slid into place
  });
  effect(() => { void app.lesson.value; void app.hint.value; void app.result.value; void app.revealed.value; void app.status.value; requestAnimationFrame(measure); });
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

  // Tests drive the real page, but need to know where cubes are.
  if (new URLSearchParams(location.search).has('test')) Object.assign(window, { determine: { stage, app, session: app.session } });
  if (import.meta.env.PROD && 'serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('./sw.js').catch(() => {});
}
void boot();
