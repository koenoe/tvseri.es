import { PHONE_BAR_HEIGHT } from '../../src/components/header/phoneBar';
import type { Box } from './parity';
import { signInAs } from './session';
import { expect, type Page, test } from './test';
import { layoutSettled, untilStable } from './viewport';

/** The middle of the part of `box` on screen below the fixed phone bar */
function visibleMiddle(page: Page, box: Box): number {
  const viewport = page.viewportSize();
  if (!viewport) throw new Error('no viewport');
  const top = Math.max(box.y, PHONE_BAR_HEIGHT);
  const bottom = Math.min(box.y + box.height, viewport.height);
  if (bottom - top < 40) throw new Error('the slice is not on screen');
  return (top + bottom) / 2;
}

export function sliceTapSuite() {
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
    // the taps aim at where the slices are: their pictures in, the page still
    await layoutSettled(page);
    return slices;
  };

  test.describe('the slice accordion on a touch screen', () => {
    test.use({ hasTouch: true, viewport: { height: 844, width: 390 } });

    test('the first tap opens a closed slice, the second follows it', async ({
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
      await expect(slices.first()).toHaveAttribute('data-open', 'false');
      expect(new URL(page.url()).pathname).toBe('/u/alex');

      // The second tap waits for the open slice to settle and aims at its
      // box, with no scroll: a locator tap that scrolled flaked in desktop
      // WebKit's touch emulation (its leftover cursor hovered the slice under it)
      await expect(second).not.toHaveAttribute('data-moving', 'true');
      await untilStable(() => second.boundingBox(), {
        message: 'the open slice kept moving',
      });
      const box = await second.boundingBox();
      if (!box) throw new Error('no layout');
      await page.touchscreen.tap(box.x + 40, visibleMiddle(page, box));
      await page.waitForURL((url) => url.pathname === href);
    });
  });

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
