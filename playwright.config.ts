import { defineConfig, devices } from '@playwright/test';

const gpu = { args: ['--use-angle=metal'] };
const url = 'http://localhost:4199/';
// Recording a trace in WebKit leaks gigabytes inside the macOS graphics driver, which only a restart gives back.
const quiet = { trace: 'off' } as const;
export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 45_000,
  fullyParallel: true,
  // Several 3D pages at once share one GPU; more than this and they slow each other down.
  workers: 6,
  reporter: [['list']],
  use: { baseURL: url, trace: 'retain-on-failure', actionTimeout: 6000 },
  webServer: { command: 'npx vite preview --port 4199 --strictPort', url, reuseExistingServer: true },
  projects: [
    { name: 'chrome', testIgnore: /perf|touch/, use: { ...devices['Desktop Chrome'], channel: 'chrome', viewport: { width: 1440, height: 900 }, launchOptions: gpu } },
    { name: 'webkit', testMatch: /play|smoke/, use: { ...devices['Desktop Safari'], ...quiet, viewport: { width: 1440, height: 900 } } },
    { name: 'firefox', testMatch: /smoke/, use: { ...devices['Desktop Firefox'], viewport: { width: 1280, height: 800 } } },
    { name: 'phone', testMatch: /touch|smoke/, use: { ...devices['Pixel 7'], channel: 'chrome', launchOptions: gpu } },
    { name: 'iphone', testMatch: /smoke/, use: { ...devices['iPhone 14'], ...quiet } },
    { name: 'perf', testMatch: /perf/, use: { channel: 'chrome', viewport: { width: 1512, height: 900 }, deviceScaleFactor: 2, launchOptions: gpu } },
  ],
});
