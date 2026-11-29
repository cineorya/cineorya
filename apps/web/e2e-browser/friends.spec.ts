import { expect, test } from './fixtures';
import { QA_USERS, expectNoHorizontalOverflow, ratingPanelRow } from './helpers';

test.describe('friends — two real browser contexts', () => {
  test.beforeEach(({}, testInfo) => {
    test.skip(
      testInfo.project.name !== 'Desktop-1440',
      'functional flow only needs to run once, not once per viewport',
    );
  });

  test('A sends a request, B accepts, both see FRIENDS; activity feed and notification update; then block tears it down', async ({
    pageAsA: aPage,
    pageAsB: bPage,
  }) => {
    // Clean slate: if a friendship/block already exists from a previous
    // run, undo it via the public profile page before starting.
    await aPage.goto(`/users/${QA_USERS.b.username}`);
    await aPage.waitForLoadState('networkidle');
    const removeFriendBtn = aPage.getByRole('button', { name: /remove friend/i });
    if (await removeFriendBtn.isVisible().catch(() => false)) {
      await removeFriendBtn.click();
      await aPage.waitForTimeout(400);
    }
    const unblockBtn = aPage.getByRole('button', { name: /unblock/i });
    if (await unblockBtn.isVisible().catch(() => false)) {
      await unblockBtn.click();
      await aPage.waitForTimeout(400);
    }

    // A sends the request from the Friends page's user search.
    await aPage.goto('/friends');
    await aPage.getByPlaceholder(/search users by username/i).fill(QA_USERS.b.username);
    await aPage.waitForTimeout(600);
    const addFriendBtn = aPage.getByRole('button', { name: /add friend/i });
    if (await addFriendBtn.isVisible().catch(() => false)) {
      await addFriendBtn.click();
    }
    await expectNoHorizontalOverflow(aPage);

    // B sees the incoming request and accepts it.
    await bPage.goto('/friends');
    await bPage.getByRole('button', { name: /incoming requests/i }).click();
    await expect(bPage.getByText(QA_USERS.a.username)).toBeVisible({ timeout: 5000 });
    await bPage.getByRole('button', { name: /^accept$/i }).click();
    await bPage.waitForTimeout(500);

    await bPage.getByRole('button', { name: /^friends/i }).first().click();
    await expect(bPage.getByText(QA_USERS.a.username)).toBeVisible();

    await aPage.reload();
    await aPage.getByRole('button', { name: /^friends/i }).first().click();
    await expect(aPage.getByText(QA_USERS.b.username)).toBeVisible();

    // B rates a movie; A should see it on the home Friends Activity row and
    // get a notification.
    await bPage.goto('/movies/578'); // Jaws — unlikely to collide with other QA ratings
    await bPage.waitForLoadState('networkidle');
    // Make this B's FIRST rating of the title: the activity entry and the
    // "rated" notification are only created on a first rating, never on an
    // edit. B's leftover rating from earlier runs meant this step only ever
    // edited, and the assertion below passed by accident on an OLD "rated"
    // notification — until newer notifications pushed it off page one.
    const editBtn = bPage.getByRole('button', { name: /^edit rating$/i });
    if (await editBtn.isVisible()) {
      await editBtn.click();
      const panel = bPage
        .locator('div')
        .filter({ has: bPage.getByPlaceholder(/write a review/i) })
        .last();
      await panel.getByRole('button', { name: 'Delete', exact: true }).click();
      await expect(bPage.getByRole('button', { name: /^rate$/i })).toBeVisible();
    }
    await bPage.getByRole('button', { name: /^rate$/i }).click();
    for (const label of ['Plot', 'Acting', 'Visuals', 'Music', 'Overall']) {
      await ratingPanelRow(bPage, label).getByRole('button', { name: '9', exact: true }).click();
    }
    await bPage.getByRole('button', { name: /^save rating$/i }).click();
    await bPage.waitForTimeout(800);

    await aPage.goto('/');
    await aPage.waitForLoadState('networkidle');
    await expect(aPage.getByText(QA_USERS.b.username).first()).toBeVisible({ timeout: 5000 });

    await aPage.goto('/notifications');
    await aPage.waitForLoadState('networkidle');
    await expect(aPage.getByText(/rated/i).first()).toBeVisible({ timeout: 5000 });
    await expectNoHorizontalOverflow(aPage);

    // A blocks B — friendship must tear down on both sides.
    await aPage.goto(`/users/${QA_USERS.b.username}`);
    await aPage.waitForLoadState('networkidle');
    await aPage.getByRole('button', { name: /^block$/i }).click();
    await aPage.waitForTimeout(500);
    await expect(aPage.getByRole('button', { name: /unblock/i })).toBeVisible();

    await bPage.goto('/friends');
    await bPage.getByRole('button', { name: /^friends/i }).first().click();
    await expect(bPage.getByText(QA_USERS.a.username)).toHaveCount(0);

    // Clean up: unblock so repeated runs start from a known state.
    await aPage.getByRole('button', { name: /unblock/i }).click();
  });
});
