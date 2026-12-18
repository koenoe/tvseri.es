import { consoleErrors } from './helpers/consoleErrors';
import { signInAs, stubFault } from './helpers/session';
import { expect, type Page, test } from './helpers/test';
import { linkedStatus } from './stub-api/fixtures/settings/connectionStatus';

/**
 * No hydration error in the console, one page of each kind (the signed-in
 * show page is `show-viewer.spec.ts`'s; Home is `security-headers.spec.ts`'s,
 * which fails on any console or page error there). The pre-paint
 * scripts change `<html>` before React hydrates (`data-stats-year`,
 * `data-show-prompt`, `data-region`), so the root layout's `<html>` carries
 * `suppressHydrationWarning`; nothing below it may mismatch.
 *
 * A production build only reports structural mismatches. For the attribute
 * check run this spec against `next dev` (`E2E_PORT` of a dev server with the
 * stub: Playwright reuses a server that already answers).
 */
const THIS_YEAR = new Date().getUTCFullYear();

const PAGES = [
  ['Discover', '/discover'],
  ['a show', '/136315/the-bear'],
  ['Stats', `/u/lena/stats/${THIS_YEAR - 1}`],
] as const;

const HYDRATION = /hydrat|didn'?t match|did not match|#418|#423|#425/i;

/** The page has loaded and hydrated: the lazy search chunk marks it */
async function settle(page: Page) {
  await expect(page.locator('html')).toHaveAttribute('data-search-ready', '');
}

test.describe('hydration', () => {
  for (const [name, url] of PAGES) {
    test(`${name} hydrates with no error`, async ({ page }) => {
      const errors = consoleErrors(page);
      await page.goto(url);
      await settle(page);
      expect(errors.filter((text) => HYDRATION.test(text))).toEqual([]);
    });
  }

  test('a profile, signed in, hydrates with no error', async ({
    context,
    page,
  }) => {
    await signInAs(context, 'alex');
    const errors = consoleErrors(page);
    await page.goto('/u/alex');
    await settle(page);
    expect(errors.filter((text) => HYDRATION.test(text))).toEqual([]);
  });

  test('Settings, Plex with its week, signed in, hydrates with no error', async ({
    context,
    page,
  }) => {
    await signInAs(context, 'rae');
    const errors = consoleErrors(page);
    await page.goto('/settings/connected-apps');
    await settle(page);
    // Plex's pass draws its week on its face, on this clock
    await expect(
      page.getByRole('group', { name: 'Your week on Plex' }).first(),
    ).toBeVisible();
    // A link's pass over the others, which are out of reach as they hydrate
    await stubFault('rae', {
      body: linkedStatus(),
      mode: 'answer',
      path: '/me/connections/netflix',
    });
    await page.goto('/settings/connected-apps?app=plex');
    await settle(page);
    expect(errors.filter((text) => HYDRATION.test(text))).toEqual([]);
  });
});
