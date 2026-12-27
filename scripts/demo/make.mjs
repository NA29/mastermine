// Makes the demo film: node scripts/demo/make.mjs [wide|tall] [out folder] [moments per picture]
// Needs Chrome, and FFMPEG pointing at a working ffmpeg. SOUND=1 only makes the sound again and puts it under the pictures there are.
import { chromium } from '@playwright/test';
import { spawn, execFileSync } from 'node:child_process';
import { once } from 'node:events';
import { existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'vite';
import { score } from './score.mjs';

const [shape = 'wide', out = 'demo', moments = '40'] = process.argv.slice(2), ffmpeg = process.env.FFMPEG ?? 'ffmpeg';
mkdirSync(out, { recursive: true });
const silent = `${out}/.${shape}.mp4`, pcm = `${out}/.${shape}.pcm`, film = `${out}/mastermine-${shape}.mp4`;
const server = await createServer({ server: { port: 0, host: '127.0.0.1', hmr: false }, logLevel: 'error' }); await server.listen();
const browser = await chromium.launch({ channel: 'chrome', args: ['--use-angle=metal'] }), page = await browser.newPage();
page.on('pageerror', (e) => { console.error(e); process.exit(1); });
await page.goto(`http://127.0.0.1:${server.httpServer.address().port}/scripts/demo/index.html${shape === 'tall' ? '?tall' : ''}`);
await page.waitForFunction(() => window.ready);
writeFileSync(pcm, score(await page.evaluate(() => window.events)));
if (!process.env.SOUND || !existsSync(silent)) {
  const pipe = spawn(ffmpeg, ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-c:v', 'mjpeg', '-framerate', '60', '-i', '-', '-vf', 'scale=in_range=pc:out_range=tv:in_color_matrix=bt601:out_color_matrix=bt709,format=yuv420p',
    '-c:v', 'libx264', '-preset', 'slow', '-crf', '16', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv', silent], { stdio: ['pipe', 'inherit', 'inherit'] });
  const { frames } = await page.evaluate(() => window.ready);
  for (let n = 0; n < frames; n++) if (!pipe.stdin.write(Buffer.from(await page.evaluate(([n, m]) => window.picture(n, m, 0.98), [n, +moments]), 'base64'))) await once(pipe.stdin, 'drain');
  pipe.stdin.end(); const [code] = await once(pipe, 'close'); if (code) process.exit(code);
}
await browser.close(); await server.close();
execFileSync(ffmpeg, ['-y', '-loglevel', 'error', '-i', silent, '-f', 's16le', '-ar', '48000', '-ac', '2', '-i', pcm, '-c:v', 'copy', '-af', 'volume=-1.5dB,alimiter=limit=0.8:level=0', '-c:a', 'aac', '-b:a', '256k', '-movflags', '+faststart', film], { stdio: 'inherit' });
if (!process.env.KEEP && !process.env.SOUND) { rmSync(silent); rmSync(pcm); }
console.log(film);
