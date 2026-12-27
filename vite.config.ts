import preact from '@preact/preset-vite';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import type { Plugin } from 'vite';
import { defineConfig } from 'vitest/config';

/** Writes a service worker that knows every built file, so one visit is enough to play offline. */
const offline = (): Plugin => ({
  name: 'offline',
  apply: 'build',
  generateBundle(_o, bundle) {
    const files = ['./', './recover.js', './icon.svg', './icon-192.png', './icon-512.png', './icon-180.png', './manifest.webmanifest',
      ...Object.keys(bundle).filter((f) => !f.endsWith('.html') && !f.endsWith('.map') && !f.endsWith('.woff')).map((f) => './' + f)];
    const version = createHash('sha256').update(files.join()).digest('hex').slice(0, 10);
    this.emitFile({ type: 'asset', fileName: 'sw.js', source: `const CACHE = 'mastermine-${version}';
const FILES = ${JSON.stringify(files)};
addEventListener('install', (e) => e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => skipWaiting())));
addEventListener('activate', (e) => e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith('mastermine-') && k !== CACHE).map((k) => caches.delete(k)))).then(() => clients.claim())));
addEventListener('fetch', (e) => {
  const { origin, pathname } = new URL(e.request.url);
  if (e.request.method !== 'GET' || origin !== location.origin || pathname.startsWith('/api/') || pathname === '/admin') return;
  // Pages come from the network when there is one, so updates arrive. Offline, the page and the files it names
  // both come from this one build. Hashed files never change.
  if (e.request.mode === 'navigate') {
    e.respondWith(fetch(e.request).catch(() => caches.match('./', { ignoreVary: true })));
  } else e.respondWith(caches.match(e.request, { ignoreVary: true }).then((r) => r || fetch(e.request)));
});
` });
  },
});

/** Messages, Discord and the like only fetch a preview picture from a full address, so the page has to know its own. */
const share = (): Plugin => ({
  name: 'share',
  apply: 'build',
  transformIndexHtml(html) {
    const { homepage } = JSON.parse(readFileSync('package.json', 'utf8')) as { homepage?: string };
    if (!homepage) { this.warn('No "homepage" in package.json, so shared links will have no picture.'); return html; }
    const at = new URL(homepage);
    if (at.protocol !== 'https:' || at.pathname !== '/') throw new Error('"homepage" in package.json has to look like https://example.com');
    return html.replace('content="./share.jpg"', `content="${at.origin}/share.jpg"`).replace('<meta property="og:type"', `<link rel="canonical" href="${at.origin}/" />\n    <meta property="og:url" content="${at.origin}/" />\n    <meta property="og:type"`);
  },
});

export default defineConfig({
  base: './',
  plugins: [preact(), offline(), share()],
  // Not the usual 'assets': browsers that came by during an update on 27 December 2026 may remember files there as missing.
  build: { target: 'es2022', assetsDir: 'files', chunkSizeWarningLimit: 900 },
  worker: { format: 'es' },
  // `npm run dev` runs the Worker next to this.
  server: { proxy: { '/api': { target: 'http://localhost:8787', ws: true } } },
  test: { include: ['tests/unit/**/*.test.ts'] },
});
