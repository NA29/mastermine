// Draws public/share.jpg, the picture shown with a shared link, from the game itself. Needs `npm run preview` running.
import { chromium } from '@playwright/test';
const browser = await chromium.launch({ channel: 'chrome', args: ['--use-angle=metal'] });
const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, colorScheme: 'light' });
await page.goto('http://localhost:4199/?test');
await page.waitForFunction(() => window.mastermine && document.body.classList.contains('ready'));
await page.evaluate(async () => {
  const { session, stage } = window.mastermine, wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const name = document.querySelector('.title header').cloneNode(true);
  session.begin({ shape: 'block', dims: [6, 6, 6], mines: 24, mode: 'classic', seed: 12, noGuess: true }, { kind: 'free', key: 'medium block classic' });
  session.primary(5 + 6 * (5 + 6 * 5));
  await wait(1500);
  // Work in from the corner nearest the camera.
  const g = session.game, far = (c) => { const x = c % 6, y = Math.floor(c / 6) % 6, z = Math.floor(c / 36); return (5 - x) + (5 - y) + (5 - z); };
  for (const c of [...g.topo.cells].sort((a, b) => far(a) - far(b))) if (!g.over && !g.state[c] && far(c) < 7) stage.play(g.mines[c] ? g.mark(c) : g.open(c), c);
  document.getElementById('ui').style.display = 'none';
  Object.assign(name.style, { position: 'fixed', left: '64px', top: '232px', color: '#fff' });
  name.querySelector('.wordmark').style.fontSize = '97px';
  Object.assign(name.querySelector('p').style, { fontSize: '29px', fontWeight: 600, marginTop: '30px' });
  document.body.append(name);
  stage.rig.face(0.72, 0.5);
  for (let k = 0; k < 40; k++) { stage.resize(1200, 630, { top: 6, bottom: 6, left: 590 }); await wait(50); }
});
await page.screenshot({ path: 'public/share.jpg', type: 'jpeg', quality: 90 });
await browser.close();
