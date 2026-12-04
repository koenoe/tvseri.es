import { instant } from '@next/playwright';
import { afterRelease } from './helpers/instantRelease';
import { signInAs } from './helpers/session';
import { expect, test } from './helpers/test';
import { pageSettled, phoneScrollbars, untilStable } from './helpers/viewport';

/**
 * The profile (`/u/{username}`). Signed out it is the 401 page
 * with the way to the public stats. Signed in, the frame (sidebar and
 * tab bar) is the static shell and everything about the viewer streams in.
 *
 * Signed-in tests sign in through the auth stub (`e2e/stub-auth`).
 */

test.describe('profile signed out', () => {
  test('every profile page is the 401, with the way to the public stats', async ({
    page,
  }) => {
    await page.goto('/u/alex/history');
    await expect(
      page.getByRole('heading', { name: /Sign in to see @alex’s profile/ }),
    ).toBeVisible();
    await expect(
      page.getByRole('link', { name: /See @alex’s stats/ }),
    ).toHaveAttribute('href', /\/u\/alex\/stats\/\d{4}$/);
    await page.goto('/u/juno/calendar');
    await expect(
      page.getByRole('heading', { name: /Sign in to see @juno’s profile/ }),
    ).toBeVisible();
    // no dead end: someone without stats has no stats page to link to
    await page.goto('/u/nina');
    await expect(
      page.getByText('@nina has no public stats yet.', { exact: false }),
    ).toBeVisible();
    await expect(page.getByRole('link', { name: /stats/ })).toHaveCount(0);
  });

  // a handle nobody has is the 404, never "sign in to see" them
  test('an unknown handle is the 404, not a sign-in prompt', async ({
    page,
  }) => {
    await page.goto('/u/nobody-by-this-name');
    await expect(
      page.getByText(/not found|doesn.t exist|404/i).first(),
    ).toBeVisible();
    await expect(
      page.getByRole('heading', { name: /Sign in to see/ }),
    ).toHaveCount(0);
  });
});

test.describe('profile signed in', () => {
  test.beforeEach(async ({ page }) => {
    await signInAs(page.context(), 'alex');
  });

  test('is instant on an initial load, then streams the owner page', async ({
    page,
    baseURL,
  }) => {
    await instant(
      page,
      async () => {
        await page.goto('/u/alex');
        await expect(
          page.getByRole('navigation', { name: 'Profile' }),
        ).toBeVisible();
      },
      { baseURL },
    );
    await expect(page.getByRole('heading', { name: 'Up next' })).toBeVisible({
      timeout: afterRelease(),
    });
    await expect(
      page.getByRole('link', { name: 'Edit profile' }),
    ).toBeVisible();
  });

  test('the History tab is instant and keeps the identity mounted', async ({
    page,
  }) => {
    await page.goto('/u/alex');
    const sidebar = page.getByRole('complementary', { name: 'About alex' });
    await expect(sidebar).toBeVisible();
    // the same node after the switch: the identity is the layout's, not the page's
    await page
      .locator('[data-slot="profile-identity"]')
      .evaluate((node) => node.setAttribute('data-kept', ''));
    await instant(page, async () => {
      await page
        .getByRole('navigation', { name: 'Profile' })
        .getByRole('link', { name: 'History' })
        .click();
      await page.waitForURL('**/u/alex/history');
      await expect(sidebar).toBeVisible();
      await expect(
        page.getByRole('heading', { level: 2, name: 'History' }),
      ).toBeVisible();
      await expect(
        page.getByRole('heading', { name: 'Jump to' }),
      ).toBeVisible();
    });
    await expect(
      page.locator('[data-slot="profile-identity"][data-kept]'),
    ).toHaveCount(1);
    // the identity is the same on every page: a sub-page keeps Watches on
    await expect(sidebar.getByText('Watches on')).toBeVisible();
    // the overview's blocks went with the overview (the tail sits outside the aside)
    await expect(
      page.getByRole('region', { exact: true, name: 'Pick one' }),
    ).toHaveCount(0);
  });

  // NavigationTracker: Next only scrolls a new leaf into view, so a
  // tab under the identity landed mid-page
  test.describe('on a phone', () => {
    test.use({ viewport: { height: 844, width: 390 } });
    test.beforeEach(async ({ page }) => {
      await phoneScrollbars(page, 390);
    });

    test('a tab opens at the top of the page, not at the last tab’s place', async ({
      page,
    }) => {
      await page.goto('/u/alex/library');
      const tabs = page.getByRole('navigation', { name: 'Profile' });
      await expect(tabs).toBeVisible();
      // the identity above the tabs has streamed in: measured before it, the
      // tabs sat at the page's top and the target was -8 (CI)
      await pageSettled(page);
      // scrolled until the tabs reach the top of the screen
      const top = await tabs.evaluate(
        (nav) => nav.getBoundingClientRect().top + window.scrollY - 8,
      );
      expect(top).toBeGreaterThan(0);
      await page.evaluate((y) => window.scrollTo(0, y), top);
      await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(top);
      await tabs.getByRole('link', { name: 'Overview' }).click();
      await page.waitForURL((url) => url.pathname === '/u/alex');
      await expect(page.locator('[data-slot="profile-tail"]')).toBeVisible();
      await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
    });
  });

  // A click without intent gets the Stats route's App Shell: the year's
  // skeleton commits at once, the year streams in
  test('the Stats tab is instant', async ({ page }) => {
    await page.goto('/u/alex');
    const stats = page
      .getByRole('navigation', { name: 'Profile' })
      .getByRole('link', { name: 'Stats' });
    await expect(stats).toBeVisible();
    await instant(page, async () => {
      await stats.click();
      await page.waitForURL(/\/u\/alex\/stats\/\d{4}$/);
      await expect(page.getByTestId('route-stats')).toBeAttached();
      await expect(
        page.locator('[data-placeholder="stats-header"]'),
      ).toBeVisible();
      await expect(page.locator('[data-slot="stats-header"]')).toHaveCount(0);
    });
    await expect(page.locator('[data-slot="stats-header"]')).toBeVisible({
      timeout: afterRelease(),
    });
  });

  test("someone else's profile is read as a match", async ({ page }) => {
    await page.goto('/u/juno');
    await expect(
      page.getByRole('heading', { name: 'Watching now' }),
    ).toBeVisible();
    await expect(page.getByRole('button', { name: 'Following' })).toBeVisible();
  });
});

// The shell can't know the viewer: the display cookie picks the visitor's
// placeholders before the first paint, and the tabs, named from the URL,
// stream in with the session's check, before the profile read
test('someone else’s profile is instant on an initial load', async ({
  baseURL,
  page,
}) => {
  await signInAs(page.context(), 'nina');
  await instant(
    page,
    async () => {
      await page.goto('/u/alex');
      await expect(
        page.locator('[data-placeholder="profile-identity"]'),
      ).toBeVisible();
      await expect(
        page.getByRole('navigation', { name: 'Profile' }),
      ).toBeVisible();
      await expect(
        page.locator('[data-placeholder="your-match"]'),
      ).toBeVisible();
      // the lock holds the stream: the card itself is not in the shell
      await expect(
        page.getByRole('region', { name: 'Your match with alex' }),
      ).toHaveCount(0);
    },
    { baseURL },
  );
  await expect(
    page.getByRole('region', { name: 'Your match with alex' }),
  ).toBeVisible({ timeout: afterRelease() });
  await expect(
    page
      .getByRole('navigation', { name: 'Profile' })
      .getByRole('link', { name: 'History' }),
  ).toHaveAttribute('href', '/u/alex/history');
});

/**
 * Real data is heavier than the tidy fixtures: sam has a 26-episode run in
 * Catching up with a long title, and a single watched episode. Nothing may
 * make a phone's page scroll sideways.
 */
test('profile with real-data shapes never scrolls sideways at 390px', async ({
  page,
}) => {
  await signInAs(page.context(), 'sam');
  await page.setViewportSize({ height: 900, width: 390 });
  await phoneScrollbars(page, 390);
  const widths = () =>
    page.evaluate(() => ({
      clientWidth: document.documentElement.clientWidth,
      scrollWidth: document.documentElement.scrollWidth,
    }));
  for (const path of [
    '/u/sam',
    '/u/sam/history',
    '/u/sam/library',
    '/u/sam/library/watching',
    '/u/sam/library/watchlist',
    '/u/sam/library/favourites',
    '/u/sam/library/finished',
    '/u/sam/circle',
  ]) {
    await page.goto(path);
    await expect(
      page.getByRole('navigation', { name: 'Profile' }),
    ).toBeVisible();
    // the streamed blocks have arrived and the page has stopped growing
    await untilStable(widths, { message: `${path} stops changing width` });
    const { clientWidth, scrollWidth } = await widths();
    expect(scrollWidth, path).toBeLessThanOrEqual(clientWidth);
  }
});

// Every tab on day 0 too: an empty page says how it fills. Stats opens on
// the year with nothing logged.
test('day 0 has all six tabs; Stats opens on an empty year', async ({
  page,
}) => {
  await signInAs(page.context(), 'nina');
  await page.goto('/u/nina');
  const tabs = page.getByRole('navigation', { name: 'Profile' });
  await expect(tabs.getByRole('link')).toHaveText([
    'Overview',
    'Calendar',
    'Library',
    'History',
    'Circle',
    'Stats',
  ]);
  await tabs.getByRole('link', { name: 'Stats' }).click();
  await page.waitForURL(/\/u\/nina\/stats\/\d{4}$/);
  await expect(
    page.getByText(/^nina has nothing logged with a date in \d{4}\.$/),
  ).toBeVisible();
});

/**
 * Paused's Stop all with more shows than one answer took (28 here; it once
 * sent nothing past 20 and showed the error toast, until the lane's bulk
 * answer became the Library's bulk action): every row leaves, the toast
 * says so with one Undo, and Undo brings them back.
 */
test('Paused: Stop all stops every show at once, with one Undo', async ({
  page,
}) => {
  await signInAs(page.context(), 'marathonwatcher-2026');
  await page.goto('/u/marathonwatcher-2026');
  const paused = page.getByRole('region', { name: 'Paused' });
  await paused.scrollIntoViewIfNeeded();
  await paused.getByRole('button', { name: 'Stop all' }).click();
  await expect(paused.getByText('Nothing paused')).toBeVisible();
  await expect(page.getByText('Stopped 28 series')).toBeVisible();
  await expect(page.getByText(/^Couldn’t save that/)).toHaveCount(0);
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(
    paused.getByRole('button', { name: 'Show all 28' }),
  ).toBeVisible();
});

/**
 * A tab link back to the overview after Coming up's Show all (the route
 * kept in <Activity>): its first revealed ticket took focus again as the
 * route came back, and the page scrolled down to it. Focus moves only for
 * the press.
 */
test('coming back to the overview after Show all moves no focus and no scroll', async ({
  page,
}) => {
  await signInAs(page.context(), 'marathonwatcher-2026');
  await page.goto('/u/marathonwatcher-2026');
  const comingUp = page.getByRole('region', { name: 'Coming up' });
  await comingUp.getByRole('button', { name: /^Show all \d+$/ }).click();
  await expect(
    comingUp.getByRole('button', { name: 'Show fewer' }),
  ).toHaveAttribute('aria-expanded', 'true');
  // the press itself still hands focus to the first ticket it opened
  await expect(
    comingUp.locator('[data-rest] a[href]:not([tabindex="-1"])').first(),
  ).toBeFocused();
  const tabs = page.getByRole('navigation', { name: 'Profile' });
  await tabs.getByRole('link', { name: 'Library' }).click();
  await page.waitForURL('**/u/marathonwatcher-2026/library');
  await tabs.getByRole('link', { name: 'Overview' }).click();
  await page.waitForURL((url) => url.pathname === '/u/marathonwatcher-2026');
  await expect(comingUp).toBeVisible();
  await pageSettled(page);
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
  expect(
    await comingUp.evaluate((region) =>
      region.contains(document.activeElement),
    ),
  ).toBe(false);
});

/**
 * A handle nobody has, signed in: the 404, not the data-down page, and its
 * tab title doesn't name the user (it once did). A real profile keeps its
 * title.
 */
test('an unknown profile is the 404, its title naming nobody', async ({
  page,
}) => {
  await signInAs(page.context(), 'alex');
  await page.goto('/u/nobody-by-this-name');
  await expect(page.getByText('Page not found')).toBeVisible();
  await expect(page.getByText('Something broke')).toHaveCount(0);
  expect(await page.title()).not.toContain('@nobody-by-this-name');
  await page.goto('/u/juno/library/favourites');
  await expect(page).toHaveTitle(/@juno’s favourites/);
});
