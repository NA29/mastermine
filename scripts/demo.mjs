// Films the game for a short demo, frame by frame, from the real renderer, with the real sounds.
//   node scripts/demo.mjs [wide|tall] [out folder] [from second] [to second] [draw every nth frame]
// Needs FFMPEG to point at a working ffmpeg. Without a range it makes the whole video.
import { chromium } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'vite';
import { film } from './demo-scene.mjs';

const [shape = 'wide', out = 'demo', from = '0', to = '', nth = '1'] = process.argv.slice(2);
const tall = shape === 'tall', fps = 60, step = +nth, LONG = 14.6, start = Math.round(+from * fps), end = Math.round((to ? +to : LONG) * fps);
const view = tall ? { width: 720, height: 1280 } : { width: 1280, height: 720 }, HANDS = 5;
const dir = `${out}/frames-${shape}`;
const redraw = !process.env.KEEP; // KEEP=1: the pictures are there already, only the sound and the video are made again
if (redraw) rmSync(dir, { recursive: true, force: true });
mkdirSync(dir, { recursive: true });

const server = await createServer({ server: { port: 0, host: '127.0.0.1' }, logLevel: 'error' });
await server.listen();
const url = `http://127.0.0.1:${server.httpServer.address().port}/?test`;
const browser = await chromium.launch({ channel: 'chrome', args: ['--use-angle=metal'] });
let cues = [];
// Every page plays the whole film, and each draws its own share of the frames.
await Promise.all(Array.from({ length: redraw ? HANDS : 1 }, async (_, hand) => {
  const page = await browser.newPage({ viewport: view, deviceScaleFactor: 2, colorScheme: 'light' });
  page.on('pageerror', (e) => console.error(e.message));
  await page.route('**/api/**', (r) => r.fulfill({ json: {} }));
  await page.goto(url);
  await page.waitForFunction(() => window.mastermine && document.body.classList.contains('ready'));
  await page.evaluate(film, { tall, fps });
  for (let n = 0; n < end; n++) {
    const k = (n - start) / step, mine = redraw && k >= 0 && Number.isInteger(k) && k % HANDS === hand;
    if (!mine) { await page.evaluate((n) => window.shoot(n, false), n); continue; }
    await page.evaluate((n) => window.shoot(n, true), n);
    await page.screenshot({ path: `${dir}/${String(k).padStart(5, '0')}.jpg`, type: 'jpeg', quality: 97 });
  }
  if (hand) return;
  cues = await page.evaluate(() => window.cues);
  if (to) return;
  // The same sounds the game makes, laid out in time instead of played.
  const wav = await page.evaluate(async ({ cues, long }) => {
    const rate = 48000, off = new OfflineAudioContext(2, long * rate, rate);
    let when = 0;
    Object.defineProperties(off, { currentTime: { get: () => when }, state: { get: () => 'running' } });
    window.AudioContext = function () { return off; };
    const { Sound } = await import('/src/audio/sound.ts'), s = new Sound();
    s.unlock();
    for (const [at, name, ...args] of cues) if (at < long) { when = at; s.voices = 0; s[name](...args); }
    const buf = await off.startRendering(), a = buf.getChannelData(0), b = buf.getChannelData(1), pcm = new Int16Array(a.length * 2);
    let top = 0; for (let i = 0; i < a.length; i++) top = Math.max(top, Math.abs(a[i]), Math.abs(b[i]));
    const g = 0.89 / top, fade = 0.5 * rate;
    for (let i = 0; i < a.length; i++) { const f = Math.min(1, (a.length - i) / fade) * g * 32767; pcm[i * 2] = a[i] * f; pcm[i * 2 + 1] = b[i] * f; }
    let t = ''; const u = new Uint8Array(pcm.buffer); for (let i = 0; i < u.length; i += 32768) t += String.fromCharCode(...u.subarray(i, i + 32768));
    return btoa(t);
  }, { cues, long: LONG });
  writeFileSync(`${out}/sound-${shape}.pcm`, Buffer.from(wav, 'base64'));
}));
await browser.close(); await server.close();
writeFileSync(`${out}/cues-${shape}.json`, JSON.stringify(cues));
if (!to) execFileSync(process.env.FFMPEG ?? 'ffmpeg', ['-y', '-loglevel', 'error', '-framerate', String(fps), '-i', `${dir}/%05d.jpg`, '-f', 's16le', '-ar', '48000', '-ac', '2', '-i', `${out}/sound-${shape}.pcm`,
  '-vf', `scale=${tall ? '1080:1920' : '1920:1080'}:flags=lanczos:in_range=pc:out_range=tv:out_color_matrix=bt709,format=yuv420p`, '-c:v', 'libx264', '-preset', 'slow', '-crf', '17', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv',
  // The blast is far louder than a click: lift everything and hold the blast back, so clicks are heard on a phone.
  '-af', 'volume=8dB,alimiter=limit=0.84:attack=3:release=120:level=0', '-c:a', 'aac', '-b:a', '192k', '-shortest', '-movflags', '+faststart', `${out}/mastermine-${shape}.mp4`], { stdio: 'inherit' });
console.log('done', end - start, 'frames');
