import { test as base, Page } from '@playwright/test';

// Pre-authenticated page fixtures built from the storageState files
// global-setup.ts writes (one real login per QA user for the whole suite,
// instead of one per test — keeps every spec well under the backend's
// 5/min login rate limit). Use these instead of logging in via the UI in
// every test; only the dedicated login-flow tests in auth-flows.spec.ts
// should still drive the real login form.
export const test = base.extend<{ pageAsA: Page; pageAsB: Page; pageAsAdmin: Page }>({
  pageAsA: async ({ browser }, use) => {
    const context = await browser.newContext({ storageState: 'e2e-browser/.auth/user-a.json' });
    const page = await context.newPage();
    await use(page);
    await context.close();
  },
  pageAsB: async ({ browser }, use) => {
    const context = await browser.newContext({ storageState: 'e2e-browser/.auth/user-b.json' });
    const page = await context.newPage();
    await use(page);
    await context.close();
  },
  pageAsAdmin: async ({ browser }, use) => {
    const context = await browser.newContext({ storageState: 'e2e-browser/.auth/admin.json' });
    const page = await context.newPage();
    await use(page);
    await context.close();
  },
});

export { expect } from '@playwright/test';
