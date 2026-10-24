import { expect, test } from './fixtures';
import { ratingPanelRow } from './helpers';

// Titles neither QA account has touched in prior manual API QA, so each
// create/edit/delete cycle below starts from a clean slate every run.
const MOVIE_PATH = '/movies/27205'; // Inception

test.describe('rating, review and watchlist — real UI flow', () => {
  test.beforeEach(({}, testInfo) => {
    test.skip(
      testInfo.project.name !== 'Desktop-1440',
      'functional flow only needs to run once, not once per viewport',
    );
  });

  test('create, edit and delete a rating; review persists and survives reload', async ({
    pageAsA: page,
  }) => {
    await page.goto(MOVIE_PATH);
    await page.waitForLoadState('networkidle');

    await page.getByRole('button', { name: /^rate$|^edit rating$/i }).click();

    // If a leftover rating exists from an earlier run, delete it first so
    // this test always starts from "no rating".
    const deleteButton = page.getByRole('button', { name: /delete/i });
    if (await deleteButton.isVisible().catch(() => false)) {
      await deleteButton.click();
      await page.getByRole('button', { name: /^rate$/i }).click();
    }

    // Set every criterion via the RatingSelector's numbered buttons.
    for (const label of ['Plot', 'Acting', 'Visuals', 'Music', 'Overall']) {
      await ratingPanelRow(page, label).getByRole('button', { name: '8', exact: true }).click();
    }

    await page
      .getByPlaceholder(/write a review/i)
      .fill('Playwright QA review — a solid, mind-bending heist thriller.');
    await page.getByRole('button', { name: /^save rating$/i }).click();

    // Scoped to a <p> specifically — a plain getByText also matches the
    // still-open review <textarea> (same text, as its value) while the
    // panel is mid-close, causing an intermittent strict-mode violation.
    const publishedReview = page.locator('p', { hasText: 'Playwright QA review' });
    await expect(publishedReview).toBeVisible();

    // Reload and confirm the rating/review persisted, not just client state.
    await page.reload();
    await page.waitForLoadState('networkidle');
    await expect(publishedReview).toBeVisible();

    // Edit: bump Overall to 10.
    await page.getByRole('button', { name: /^edit rating$/i }).click();
    await ratingPanelRow(page, 'Overall').getByRole('button', { name: '10', exact: true }).click();
    await page.getByRole('button', { name: /^update rating$/i }).click();
    await page.waitForTimeout(500);

    // Delete it entirely, leaving no QA residue on this title.
    await page.getByRole('button', { name: /^edit rating$/i }).click();
    await page.getByRole('button', { name: /delete/i }).click();
    await page.waitForTimeout(500);
    await expect(page.getByRole('button', { name: /^rate$/i })).toBeVisible();
  });

  test("another user's spoiler review is hidden until revealed", async ({ pageAsA, pageAsB }) => {
    // B posts a spoiler-flagged review on a title A will then view.
    await pageAsB.goto('/movies/603'); // The Matrix
    await pageAsB.waitForLoadState('networkidle');
    await pageAsB.getByRole('button', { name: /^rate$|^edit rating$/i }).click();
    for (const label of ['Plot', 'Acting', 'Visuals', 'Music', 'Overall']) {
      await ratingPanelRow(pageAsB, label).getByRole('button', { name: '7', exact: true }).click();
    }
    await pageAsB.getByPlaceholder(/write a review/i).fill('Neo is actually The One, huge twist!');
    await pageAsB.getByLabel(/contains spoilers/i).check();
    await pageAsB
      .getByRole('button', { name: /^save rating$|^update rating$/i })
      .click();
    await pageAsB.waitForTimeout(500);

    // A views the same title as a different user and should see a spoiler
    // gate, not the raw text, until explicitly revealed.
    await pageAsA.goto('/movies/603');
    await pageAsA.waitForLoadState('networkidle');

    await expect(pageAsA.getByText(/neo is actually the one/i)).toHaveCount(0);
    const revealButton = pageAsA.getByRole('button', { name: /spoiler.*reveal|reveal/i });
    await expect(revealButton).toBeVisible();
    await revealButton.click();
    await expect(pageAsA.getByText(/neo is actually the one/i)).toBeVisible();
  });

  test('watchlist: add a movie, change status, reload, remove', async ({ pageAsA: page }) => {
    await page.goto('/movies/238'); // The Godfather
    await page.waitForLoadState('networkidle');

    // Start clean: if a leftover item exists from an earlier run, remove it.
    await page.getByRole('button', { name: /add to watchlist|in watchlist/i }).click();
    const preexistingRemove = page.getByRole('button', { name: /remove from watchlist/i });
    if (await preexistingRemove.isVisible().catch(() => false)) {
      await preexistingRemove.click();
      await page.waitForTimeout(400);
      await page.getByRole('button', { name: /add to watchlist/i }).click();
    }

    await page.getByRole('button', { name: 'Want to Watch', exact: true }).click();
    await page.getByRole('button', { name: /^save$/i }).click();
    await expect(page.getByRole('button', { name: /in watchlist/i })).toBeVisible({
      timeout: 5000,
    });

    await page.reload();
    await page.waitForLoadState('networkidle');
    await page.getByRole('button', { name: /in watchlist/i }).click();
    await expect(
      page.getByRole('button', { name: 'Want to Watch', exact: true }),
    ).toHaveClass(/border-red-600/);

    await page.getByRole('button', { name: 'Watched', exact: true }).click();
    await page.getByRole('button', { name: /^update$/i }).click();
    await page.waitForTimeout(400);

    await page.reload();
    await page.waitForLoadState('networkidle');
    await page.getByRole('button', { name: /in watchlist/i }).click();
    await expect(page.getByRole('button', { name: 'Watched', exact: true })).toHaveClass(
      /border-red-600/,
    );

    // Clean up: remove from watchlist.
    await page.getByRole('button', { name: /remove from watchlist/i }).click();
    await page.waitForTimeout(400);
    await expect(page.getByRole('button', { name: /add to watchlist/i })).toBeVisible();
  });

  test('watchlist: TV show through WATCHING with season/episode', async ({ pageAsA: page }) => {
    await page.goto('/tv/1399'); // Game of Thrones
    await page.waitForLoadState('networkidle');

    await page.getByRole('button', { name: /add to watchlist|in watchlist/i }).click();
    const preexistingRemove = page.getByRole('button', { name: /remove from watchlist/i });
    if (await preexistingRemove.isVisible().catch(() => false)) {
      await preexistingRemove.click();
      await page.waitForTimeout(400);
      await page.getByRole('button', { name: /add to watchlist/i }).click();
    }

    await page.getByRole('button', { name: 'Watching', exact: true }).click();
    await page.getByLabel('Season').fill('1');
    await page.getByLabel('Episode').fill('3');
    await page.getByRole('button', { name: /^save$/i }).click();
    await page.waitForTimeout(400);

    await page.reload();
    await page.waitForLoadState('networkidle');
    await page.getByRole('button', { name: /in watchlist/i }).click();
    await expect(page.getByRole('button', { name: 'Watching', exact: true })).toHaveClass(
      /border-red-600/,
    );
    await expect(page.getByLabel('Season')).toHaveValue('1');
    await expect(page.getByLabel('Episode')).toHaveValue('3');

    await page.getByRole('button', { name: /remove from watchlist/i }).click();
  });
});
