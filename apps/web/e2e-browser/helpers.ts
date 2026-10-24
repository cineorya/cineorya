import { Page, expect } from '@playwright/test';

// Shared QA credentials — intentionally not secrets, these are throwaway
// local-dev-only accounts seeded for this QA pass. Never print these in
// reports; this file only ever runs against localhost.
export const QA_USERS = {
  a: { email: 'qa.usera@example.com', password: 'BrandNewPass123!', username: 'qa_user_a' },
  b: { email: 'qa.userb@example.com', password: 'QaPassword123!', username: 'qa_user_b' },
  admin: { email: 'qa.admin@example.com', password: 'QaPassword123!', username: 'qa_admin' },
};

/**
 * Locates one criterion row ("Plot", "Acting", ...) inside the RatingPanel
 * form specifically — scoped to the form containing the review textarea,
 * not just "the last div on the page with this text". Movie/TV pages also
 * render a read-only "Cineorya Rating" summary further down the page with
 * the exact same criterion labels (and no buttons inside them); without
 * this scope, a plain `page.locator('div', { hasText: label }).last()`
 * intermittently resolves to that summary section instead once it mounts,
 * and then hangs forever waiting for a button that section doesn't have.
 */
export function ratingPanelRow(page: Page, label: string) {
  const panel = page
    .locator('div')
    .filter({ has: page.getByPlaceholder(/write a review/i) })
    .last();
  return panel.locator('div', { hasText: label }).last();
}

/** Fails the test if the page has any horizontal overflow beyond its own
 * viewport — the one hard rule from the QA brief (carousels/tables may
 * scroll internally, but the page body itself must never). */
export async function expectNoHorizontalOverflow(page: Page) {
  const { scrollWidth, clientWidth } = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    clientWidth: document.documentElement.clientWidth,
  }));
  expect(
    scrollWidth,
    `document.documentElement.scrollWidth (${scrollWidth}) exceeds clientWidth (${clientWidth}) — horizontal page overflow`,
  ).toBeLessThanOrEqual(clientWidth + 1); // +1px tolerance for subpixel rounding
}

/** Attaches console/pageerror listeners and returns the collected messages
 * so a test can assert on them after driving the page. */
export function collectConsoleIssues(page: Page) {
  const errors: string[] = [];
  const failedRequests: string[] = [];

  page.on('console', (msg) => {
    if (msg.type() === 'error') {
      errors.push(msg.text());
    }
  });
  page.on('pageerror', (err) => {
    errors.push(`pageerror: ${err.message}`);
  });
  page.on('requestfailed', (req) => {
    failedRequests.push(`${req.method()} ${req.url()} — ${req.failure()?.errorText}`);
  });

  return { errors, failedRequests };
}
