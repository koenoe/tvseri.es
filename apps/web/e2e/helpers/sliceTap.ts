import { expect, type Page, test } from '@playwright/test';

import { signInAs } from './session';

/**
 * The slice accordion on a touch screen, shared by the Chromium and WebKit
 * specs (the owner's Favourites on a 390 phone): the first tap on a closed
 * slice opens it and stays on the page; a tap on the open slice follows its
 * link. A mouse still opens a slice on hover and follows it on click.
 */
/** `mouse`: the hover-then-click case, which only Chromium needs to run */
export function sliceTapSuite({ mouse = true } = {}) {
  const openFavourites = async (page: Page) => {
    await page.goto('/u/alex');
    // hydrated: the header's username slot stops pulsing
    await page.waitForFunction(
      () => !document.querySelector('header [data-viewer-pending]'),
    );
    const favourites = page.locator('[data-slot="favourites"]');
    await favourites.scrollIntoViewIfNeeded();
    const slices = favourites.locator('[data-open]');
    await expect(slices.first()).toHaveAttribute('data-open', 'true');
    await page.waitForLoadState('networkidle');
    return slices;
  };

  test.describe('the slice accordion on a touch screen', () => {
    test.use({ hasTouch: true, viewport: { height: 844, width: 390 } });

    // Quarantined 1 Dec 2026: on CI's WebKit the second tap sometimes never
    // navigates (3 of the last 6 main runs), and the first fix (tap lower,
    // clear of the header) didn't hold. Back on once its cause is found
    test.fixme('the first tap opens a closed slice, the second follows it', async ({
      context,
      page,
    }) => {
      await signInAs(context, 'alex');
      const slices = await openFavourites(page);
      const second = slices.nth(1);
      await expect(second).toHaveAttribute('data-open', 'false');
      const href = await second.locator('a').first().getAttribute('href');
      expect(href).toBeTruthy();

      await second.tap({ position: { x: 40, y: 28 } });
      await expect(second).toHaveAttribute('data-open', 'true');
      // and still here
      await expect(slices.first()).toHaveAttribute('data-open', 'false');
      expect(new URL(page.url()).pathname).toBe('/u/alex');

      // The open slice is 300px tall and Playwright may scroll it so its top
      // sits under the fixed header: tap its middle, clear of the header
      // (y 28 there hit the header, not the slice, so nothing navigated).
      await second.tap({ position: { x: 40, y: 150 } });
      await page.waitForURL((url) => url.pathname === href);
    });
  });

  if (mouse) {
    test.describe('the slice accordion with a mouse', () => {
      test.use({ viewport: { height: 844, width: 390 } });

      test('a click on a closed slice follows it (hover has opened it)', async ({
        context,
        page,
      }) => {
        await signInAs(context, 'alex');
        const slices = await openFavourites(page);
        const second = slices.nth(1);
        const href = await second.locator('a').first().getAttribute('href');
        await second.click({ position: { x: 40, y: 28 } });
        await page.waitForURL((url) => url.pathname === href);
      });
    });
  }
}
