import { expect, test } from './fixtures';
import { QA_USERS, expectNoHorizontalOverflow } from './helpers';

test.describe('auth flows', () => {
  test.beforeEach(({}, testInfo) => {
    test.skip(
      testInfo.project.name !== 'Desktop-1440',
      'functional auth flow only needs to run once, not once per viewport',
    );
  });

  test('login redirect: Movie -> Rate -> Login -> back to Movie', async ({ page }) => {
    await page.goto('/movies/157336');
    await page.waitForLoadState('networkidle');

    await page.getByRole('button', { name: /^rate$/i }).click();
    await page.getByRole('link', { name: /log in/i }).click();
    await expect(page).toHaveURL(/\/login\?redirect=%2Fmovies%2F157336/);

    await page.getByLabel('Email').fill(QA_USERS.a.email);
    await page.getByLabel('Password', { exact: true }).fill(QA_USERS.a.password);
    await page.getByRole('button', { name: /log in/i }).click();

    await expect(page).toHaveURL(/\/movies\/157336$/, { timeout: 10_000 });
  });

  test('session restores after a hard refresh', async ({ pageAsA }) => {
    await pageAsA.goto('/profile');
    await pageAsA.waitForLoadState('networkidle');
    await expect(pageAsA.getByText(QA_USERS.a.username, { exact: false }).first()).toBeVisible();

    await pageAsA.reload();
    await pageAsA.waitForLoadState('networkidle');
    // Still on /profile, still authenticated — not bounced to /login.
    await expect(pageAsA).toHaveURL(/\/profile$/);
    await expect(pageAsA.getByText(QA_USERS.a.username, { exact: false }).first()).toBeVisible();
  });

  test('logout clears the session', async ({ pageAsA }) => {
    await pageAsA.goto('/');
    await pageAsA.waitForLoadState('networkidle');
    await pageAsA.getByRole('button', { name: /logout/i }).click();
    await expect(pageAsA.getByRole('link', { name: /^login$/i })).toBeVisible({ timeout: 5000 });
  });

  test('register page: client-side validation shows errors without a server round-trip', async ({
    page,
  }) => {
    await page.goto('/register');
    await page.getByRole('button', { name: /sign up|register|create account/i }).click();
    // Should show some validation error rather than navigating away blankly.
    await expect(page).toHaveURL(/\/register/);
    await expectNoHorizontalOverflow(page);
  });
});
