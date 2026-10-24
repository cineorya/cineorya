import { expect, test } from './fixtures';
import { expectNoHorizontalOverflow } from './helpers';

const ADMIN_PAGES = ['/admin', '/admin/users', '/admin/titles', '/admin/reviews', '/admin/reports'];

for (const path of ADMIN_PAGES) {
  test(`admin page ${path} as ADMIN — loads without horizontal page overflow`, async ({
    pageAsAdmin: page,
  }, testInfo) => {
    await page.goto(path);
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(500);

    await expect(page.getByText(/access denied/i)).toHaveCount(0);
    // The page body itself must never scroll horizontally — tables inside
    // their own overflow-x-auto container are explicitly allowed to.
    await expectNoHorizontalOverflow(page);

    await page.screenshot({
      path: `qa-screenshots/${testInfo.project.name}/admin${path.replace(/\//g, '-')}.png`,
      fullPage: true,
    });
  });
}

test.describe('admin access control', () => {
  test.beforeEach(({}, testInfo) => {
    test.skip(
      testInfo.project.name !== 'Desktop-1440',
      'access-control check only needs to run once, not once per viewport',
    );
  });

  test('a regular USER sees Access denied on /admin, not a crash or the real dashboard', async ({
    pageAsA: page,
  }) => {
    await page.goto('/admin');
    await page.waitForLoadState('networkidle');
    await expect(page.getByText(/access denied/i)).toBeVisible();
    await expect(page.getByText(/admin dashboard/i)).toHaveCount(0);
  });

  test('a regular USER hitting the admin API directly gets 403, not raw data', async ({
    pageAsA: page,
  }) => {
    await page.goto('/');
    const token = await page.evaluate(() => localStorage.getItem('cineorya.accessToken'));
    const response = await page.request.get('http://localhost:3001/admin/stats', {
      headers: { Authorization: `Bearer ${token}` },
    });
    expect(response.status()).toBe(403);
  });
});
