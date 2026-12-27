import preact from '@preact/preset-vite';
import { defineConfig } from 'vite';

/** The owner's page. Built apart from the game and into the same folder, so no player downloads any of it to play offline. */
export default defineConfig({
  base: './',
  plugins: [preact()],
  build: {
    target: 'es2022', outDir: 'dist', emptyOutDir: false, copyPublicDir: false, assetsDir: 'desk',
    // /admin allows no files written into the page itself.
    assetsInlineLimit: 0,
    rolldownOptions: { input: 'admin.html' },
  },
});
