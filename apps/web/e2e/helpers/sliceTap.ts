import { expect, type Locator, type Page, test } from '@playwright/test';

import { PHONE_BAR_HEIGHT } from '../../src/components/header/phoneBar';
import { signInAs } from './session';

type Box = Readonly<{ height: number; width: number; x: number; y: number }>;

/** The box once two reads 100ms apart agree: the open animation is over */
async function settledBox(locator: Locator): Promise<Box> {
  const read: { box: Box | null; last: string } = { box: null, last: '' };
  await expect
    .poll(
      async () => {
        read.box = await locator.boundingBox();
        const now = JSON.stringify(read.box);
        const same = read.box !== null && now === read.last;
        read.last = now;
        return same;
      },
      { intervals: [100] },
    )
    .toBe(true);
  if (!read.box) throw new Error('no layout');
  return read.box;
}

/** The middle of the part of `box` on screen below the fixed phone bar */
function visibleMiddle(page: Page, box: Box): number {
  const viewport = page.viewportSize();
  if (!viewport) throw new Error('no viewport');
  const top = Math.max(box.y, PHONE_BAR_HEIGHT);
  const bottom = Math.min(box.y + box.height, viewport.height);
  if (bottom - top < 40) throw new Error('the slice is not on screen');
  return (top + bottom) / 2;
}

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

      // The second tap lands where the settled slice is, with no scroll:
      // desktop WebKit's touch emulation leaves a mouse at the first tap, and
      // when the locator tap scrolled, that mouse hovered other slices open
      // (or left the accordion, which puts the first back), each change
      // moving the target again until the test timed out. The middle of what
      // shows of it, clear of the fixed header.
      await expect(second).not.toHaveAttribute('data-moving', 'true');
      const box = await settledBox(second);
      await page.touchscreen.tap(box.x + 40, visibleMiddle(page, box));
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
