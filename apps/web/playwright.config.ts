import { defineConfig, devices } from '@playwright/test';

// Browser-based pre-prod QA against the real, already-running dev stack
// (Postgres + Redis + NestJS API on :3001 + Next.js on :3000) — not a CI
// regression suite. Run manually: `npx playwright test` from apps/web with
// both servers already up. Screenshots are QA artifacts (gitignored), not
// part of the committed repo.
export default defineConfig({
  testDir: './e2e-browser',
  outputDir: './test-results',
  globalSetup: './e2e-browser/global-setup.ts',
  // Several QA flows drive many real UI steps in one test (rate -> review
  // -> reload -> edit -> delete, or a two-user friend/block cycle) — the
  // default 30s is too tight for that much real browser round-tripping.
  timeout: 60_000,
  fullyParallel: false,
  // The backend's login rate limit (5/min) is keyed per-IP — every test in
  // this suite runs against the same localhost API, so concurrent workers
  // logging in at once would trip 429s that look like app bugs but are
  // just self-inflicted rate-limit contention. One worker keeps logins
  // sequential and well under the limit.
  workers: 1,
  retries: 0,
  // Default is 5s, which is tight for an assertion right after a reload —
  // that's a real network round-trip (page reload + React Query refetch),
  // not a fixed client-state transition, and gets slower under the dev
  // server once many tests have run back-to-back in the same session.
  expect: { timeout: 15_000 },
  reporter: [['list'], ['html', { outputFolder: './playwright-report', open: 'never' }]],
  use: {
    baseURL: 'http://localhost:3000',
    screenshot: 'only-on-failure',
    trace: 'retain-on-failure',
  },
  projects: [
    {
      name: 'Desktop-1440',
      use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 } },
    },
    {
      name: 'Tablet-768',
      use: { ...devices['Desktop Chrome'], viewport: { width: 768, height: 1024 } },
    },
    {
      name: 'Mobile-375',
      use: { ...devices['Desktop Chrome'], viewport: { width: 375, height: 812 } },
    },
  ],
});
