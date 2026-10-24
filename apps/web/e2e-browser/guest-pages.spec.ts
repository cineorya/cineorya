import { test, expect } from '@playwright/test';
import { collectConsoleIssues, expectNoHorizontalOverflow } from './helpers';

const GUEST_PAGES = [
  { path: '/', name: 'home' },
  { path: '/movies', name: 'movies-catalog' },
  { path: '/tv', name: 'tv-catalog' },
  { path: '/search', name: 'search-empty' },
  { path: '/movies/157336', name: 'movie-interstellar' },
  { path: '/tv/1396', name: 'tv-breaking-bad' },
  { path: '/people/525', name: 'person-nolan' },
  { path: '/login', name: 'login' },
  { path: '/register', name: 'register' },
  { path: '/forgot-password', name: 'forgot-password' },
];

for (const { path, name } of GUEST_PAGES) {
  test(`guest page ${path} — loads, no horizontal overflow, no console errors`, async ({
    page,
  }, testInfo) => {
    const { errors, failedRequests } = collectConsoleIssues(page);

    await page.goto(path, { waitUntil: 'networkidle' });
    // Pages fetch client-side via TanStack Query — give data a moment to
    // settle so the screenshot/overflow check reflects the loaded state,
    // not the skeleton.
    await page.waitForTimeout(800);

    await expectNoHorizontalOverflow(page);

    await page.screenshot({
      path: `qa-screenshots/${testInfo.project.name}/${name}.png`,
      fullPage: true,
    });

    const realErrors = errors.filter(
      (e) =>
        !e.includes('Download the React DevTools') &&
        !e.toLowerCase().includes('favicon'),
    );
    expect(realErrors, `console errors on ${path}: ${realErrors.join('\n')}`).toEqual([]);
    expect(
      failedRequests,
      `failed network requests on ${path}: ${failedRequests.join('\n')}`,
    ).toEqual([]);
  });
}

test('search page: tabs switch between All / Movies / TV Shows / People without horizontal overflow', async ({
  page,
}) => {
  await page.goto('/search');
  await page.getByPlaceholder(/search movies, tv shows, and people/i).fill('nolan');
  await page.waitForTimeout(1000);

  for (const tab of ['All', 'Movies', 'TV Shows', 'People']) {
    await page.getByRole('button', { name: tab, exact: true }).click();
    await page.waitForTimeout(400);
    await expectNoHorizontalOverflow(page);
  }

  // People tab should show at least one result card linking to /people/...
  await page.getByRole('button', { name: 'People', exact: true }).click();
  await page.waitForTimeout(600);
  const personLink = page.locator('a[href^="/people/"]').first();
  await expect(personLink).toBeVisible();
});

test('movie details: cast and director link to person pages', async ({ page }) => {
  await page.goto('/movies/157336');
  await page.waitForLoadState('networkidle');

  const directorLink = page.locator('a[href^="/people/"]').first();
  await expect(directorLink).toBeVisible();
  const href = await directorLink.getAttribute('href');
  expect(href).toMatch(/^\/people\/\d+$/);

  await directorLink.click();
  await expect(page).toHaveURL(/\/people\/\d+/);
  await page.waitForLoadState('networkidle');
  await expectNoHorizontalOverflow(page);
});

test('404 page renders the custom Cineorya not-found UI', async ({ page }) => {
  const response = await page.goto('/this-page-does-not-exist-qa');
  expect(response?.status()).toBe(404);
  await expect(page.locator('body')).toContainText(/not found|doesn't exist|does not exist/i);
  await expectNoHorizontalOverflow(page);
});
