/**
 * @file Playwright end-to-end test settings (step 8 of the frontend plan).
 *
 * - The tests start their own copy of the app (Vite on port 5199), so they never clash with a
 *   dev server you already have running on 5173.
 * - The app is told to use the real HTTP API (`VITE_USE_MOCK=false`), but no server is started:
 *   each test answers the app's `/api` requests itself with fixed test data
 *   (`e2e/support/fakeServer.ts`). That keeps the tests repeatable and lets them fake slow or
 *   failing replies. The real server has its own unit and integration tests.
 * - Two browsers: desktop Edge (Chromium), and WebKit, the engine behind Safari, on an
 *   iPhone-sized touch screen. On GitHub (CI) Playwright's own Chromium replaces Edge.
 * - The clock is pinned to London time so the hh:mm timestamps (FR 4.9) are predictable.
 */
import { defineConfig, devices } from '@playwright/test';

const PORT = 5199;
const inCI = !!process.env.CI;

export default defineConfig({
  testDir: './e2e',
  // Each reply waits 1–3 s behind "Jimi is typing…" (FR 4.3), so allow for a few of them.
  timeout: 60_000,
  expect: { timeout: 10_000 },
  fullyParallel: true,
  forbidOnly: inCI,
  retries: inCI ? 1 : 0,
  reporter: inCI ? [['github'], ['html', { open: 'never' }]] : [['list']],
  use: {
    baseURL: `http://localhost:${PORT}`,
    timezoneId: 'Europe/London',
    trace: 'retain-on-failure',
  },
  projects: [
    {
      name: 'desktop',
      use: { ...devices['Desktop Edge'], channel: inCI ? undefined : 'msedge' },
    },
    {
      name: 'iphone',
      use: { ...devices['iPhone 15'] },
    },
  ],
  webServer: {
    command: `npm run dev -- --port ${PORT} --strictPort`,
    url: `http://localhost:${PORT}`,
    // Environment variables beat the .env files, so this wins over any local override.
    env: { VITE_USE_MOCK: 'false' },
    reuseExistingServer: !inCI,
    timeout: 60_000,
  },
});
