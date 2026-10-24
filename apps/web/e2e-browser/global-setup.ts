import { chromium, FullConfig } from '@playwright/test';
import { QA_USERS } from './helpers';

const API_URL = 'http://localhost:3001';

/**
 * Logs each QA user in exactly once via the real API (not through the
 * login UI, and not once per test) and saves the resulting browser state
 * (the HttpOnly refresh cookie + the localStorage access token) to disk.
 * Tests load this via `storageState` instead of driving the login form —
 * this is what keeps the whole suite well under the backend's 5/min login
 * rate limit, since dozens of tests would otherwise each trigger their own
 * login POST.
 */
async function loginAndSaveState(baseURL: string, user: { email: string; password: string }, outFile: string) {
  const browser = await chromium.launch();
  const context = await browser.newContext({ baseURL });
  const page = await context.newPage();

  // Visit the app once so the context has an origin to store localStorage
  // against, and so the login POST's Set-Cookie lands on the right domain.
  await page.goto('/login');

  const response = await context.request.post(`${API_URL}/auth/login`, {
    data: { email: user.email, password: user.password },
  });
  if (!response.ok()) {
    throw new Error(
      `global-setup: login failed for ${user.email}: ${response.status()} ${await response.text()}`,
    );
  }
  const body = await response.json();

  await page.evaluate((token: string) => {
    window.localStorage.setItem('cineorya.accessToken', token);
  }, body.accessToken);

  await context.storageState({ path: outFile });
  await browser.close();
}

export default async function globalSetup(config: FullConfig) {
  const baseURL = config.projects[0]?.use.baseURL ?? 'http://localhost:3000';

  await loginAndSaveState(baseURL, QA_USERS.a, 'e2e-browser/.auth/user-a.json');
  await loginAndSaveState(baseURL, QA_USERS.b, 'e2e-browser/.auth/user-b.json');
  await loginAndSaveState(baseURL, QA_USERS.admin, 'e2e-browser/.auth/admin.json');
}
