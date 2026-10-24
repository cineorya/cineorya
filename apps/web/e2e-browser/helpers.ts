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

/**
 * In production builds, Next.js's <Link> prefetches eagerly: it fires a
 * background RSC fetch (identifiable by the `_rsc` query param Next.js
 * itself adds) for every link that scrolls into view or gets hovered, and
 * the browser legitimately cancels (`net::ERR_ABORTED`) any of those that
 * are still in flight when the page navigates away or the test ends. This
 * never happens in `next dev` (prefetching is disabled there), which is
 * why it only shows up against the production Docker stack — it is not a
 * broken request, nothing on the page actually depended on its result.
 *
 * Only this exact, narrow combination (RSC query param + aborted, not any
 * other error) is treated as expected; a real 4xx/5xx, a failed document/
 * script/style/image load, or any other errorText still fails the test.
 */
function isExpectedNextjsPrefetchAbort(req: import('@playwright/test').Request): boolean {
  const errorText = req.failure()?.errorText;
  if (errorText !== 'net::ERR_ABORTED') {
    return false;
  }
  try {
    return new URL(req.url()).searchParams.has('_rsc');
  } catch {
    return false;
  }
}

/** Attaches console/pageerror listeners and returns the collected messages
 * so a test can assert on them after driving the page. `expectedAborts` is
 * exposed separately (not asserted on) purely so a test/debugger can see
 * what was filtered out without it polluting the real-failure assertion. */
export function collectConsoleIssues(page: Page) {
  const errors: string[] = [];
  const failedRequests: string[] = [];
  const expectedAborts: string[] = [];

  page.on('console', (msg) => {
    if (msg.type() === 'error') {
      errors.push(msg.text());
    }
  });
  page.on('pageerror', (err) => {
    errors.push(`pageerror: ${err.message}`);
  });
  page.on('requestfailed', (req) => {
    const entry = `${req.method()} ${req.url()} — ${req.failure()?.errorText}`;
    if (isExpectedNextjsPrefetchAbort(req)) {
      expectedAborts.push(entry);
      return;
    }
    failedRequests.push(entry);
  });

  return { errors, failedRequests, expectedAborts };
}
