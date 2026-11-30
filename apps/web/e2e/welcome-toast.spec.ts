import { expect, test } from '@playwright/test';

import { WELCOME_COOKIE_NAME } from '../src/auth/cookies';

/**
 * The first sign-in's welcome: the callback sets the cookie, the page says
 * welcome once, after it has loaded, with its title whole on a phone. Shown
 * at hydration, its time ran out over a slow page's skeletons, and its title
 * didn't fit at 390 (2ed9e3231). Waiting for the load is unit-tested
 * (WelcomeToast.test.tsx).
 */

test('the welcome shows once the page has loaded, whole, at 360', async ({
  baseURL,
  context,
  page,
}) => {
  await page.setViewportSize({ height: 844, width: 360 });
  await context.addCookies([
    { name: WELCOME_COOKIE_NAME, url: baseURL ?? '', value: '1' },
  ]);
  const loaded = page.waitForEvent('load');
  await page.goto('/', { waitUntil: 'commit' });
  const title = page.getByText('Welcome', { exact: true });
  await loaded;
  await expect(title).toBeVisible();
  // Not truncated: the title's text fits its line
  expect(await title.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(
    true,
  );
  const button = page.getByRole('button', { name: 'Pick a username' });
  await expect(button).toBeVisible();
  expect(await button.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(
    true,
  );

  // Once: the next page says nothing
  await page.reload();
  await page.waitForLoadState('load');
  await expect(title).toHaveCount(0);
});
