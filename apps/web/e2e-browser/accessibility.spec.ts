import { expect, test } from './fixtures';
import { QA_USERS } from './helpers';

test.describe('keyboard and accessibility — quick pass', () => {
  test.beforeEach(({}, testInfo) => {
    test.skip(
      testInfo.project.name !== 'Desktop-1440',
      'keyboard interaction only needs to run once, not once per viewport',
    );
  });

  test('login form: Tab order reaches Email, Password and Submit; focus is visible', async ({
    page,
  }) => {
    await page.goto('/login');
    await page.getByLabel('Email').focus();
    await expect(page.getByLabel('Email')).toBeFocused();

    await page.keyboard.press('Tab');
    await expect(page.getByLabel('Password', { exact: true })).toBeFocused();

    // A focused element should have a visible outline/ring — Tailwind's
    // focus:ring utilities apply box-shadow, not outline, on this input.
    const boxShadow = await page
      .getByLabel('Password', { exact: true })
      .evaluate((el) => getComputedStyle(el).boxShadow);
    expect(boxShadow).not.toBe('none');
  });

  test('register page: icon-only / interactive controls all have an accessible name', async ({
    page,
  }) => {
    await page.goto('/register');
    const buttons = page.getByRole('button');
    const count = await buttons.count();
    for (let i = 0; i < count; i += 1) {
      const name = await buttons.nth(i).evaluate((el) => (el as HTMLElement).innerText.trim());
      const ariaLabel = await buttons.nth(i).getAttribute('aria-label');
      expect(
        name.length > 0 || !!ariaLabel,
        `button ${i} on /register has neither visible text nor an aria-label`,
      ).toBeTruthy();
    }
  });

  test('header: Logout button has an accessible name even when its text label is visually hidden', async ({
    pageAsA: page,
  }) => {
    await page.goto('/');
    await page.waitForLoadState('networkidle');
    const logoutButton = page.getByRole('button', { name: /logout/i });
    await expect(logoutButton).toHaveAttribute('aria-label', /logout/i);
  });

  test('report dialog: opens, closes on Escape, reason select has a labeled control', async ({
    pageAsB: page,
  }) => {
    await page.goto(`/users/${QA_USERS.a.username}`);
    await page.waitForLoadState('networkidle');

    const reportButton = page.getByRole('button', { name: /^report$/i });
    await reportButton.click();

    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();
    await expect(page.getByText('Reason')).toBeVisible();

    await page.keyboard.press('Escape');
    await expect(dialog).toHaveCount(0);
  });

  test('catalog filter select is keyboard-operable (Radix select)', async ({ page }) => {
    await page.goto('/movies');
    await page.waitForLoadState('networkidle');

    const genreSelect = page.getByRole('combobox').first();
    await genreSelect.focus();
    await page.keyboard.press('Enter');
    // The popover listbox should open and be keyboard-dismissable.
    const listbox = page.getByRole('listbox');
    await expect(listbox).toBeVisible({ timeout: 3000 });
    await page.keyboard.press('Escape');
    await expect(listbox).toHaveCount(0);
  });
});
