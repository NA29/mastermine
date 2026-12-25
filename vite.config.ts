import preact from '@preact/preset-vite';
import { createHash } from 'node:crypto';
import type { Plugin } from 'vite';
import { defineConfig } from 'vitest/config';

/** Writes a service worker that knows every built file, so one visit is enough to play offline. */
const offline = (): Plugin => ({
  name: 'offline',
  apply: 'build',
  generateBundle(_o, bundle) {
    const files = ['./', './icon.svg', './icon-192.png', './icon-512.png', './icon-180.png', './manifest.webmanifest',
      ...Object.keys(bundle).filter((f) => !f.endsWith('.html') && !f.endsWith('.map') && !f.endsWith('.woff')).map((f) => './' + f)];
    const version = createHash('sha256').update(files.join()).digest('hex').slice(0, 10);
    this.emitFile({ type: 'asset', fileName: 'sw.js', source: `const CACHE = 'determine-${version}';
const FILES = ${JSON.stringify(files)};
addEventListener('install', (e) => e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => skipWaiting())));
addEventListener('activate', (e) => e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith('determine-') && k !== CACHE).map((k) => caches.delete(k)))).then(() => clients.claim())));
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

export default defineConfig({
  base: './',
  plugins: [preact(), offline()],
  build: { target: 'es2022', chunkSizeWarningLimit: 900 },
  worker: { format: 'es' },
  // `npm run dev` runs the Worker next to this.
  server: { proxy: { '/api': { target: 'http://localhost:8787', ws: true } } },
  test: { include: ['tests/unit/**/*.test.ts'] },
});
