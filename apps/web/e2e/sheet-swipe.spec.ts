import { signInAs } from './helpers/session';
import { expect, type Locator, type Page, test } from './helpers/test';
import { untilStable } from './helpers/viewport';

/**
 * Swipe down to close a phone bottom sheet (`useSheetSwipe`). The swipe is
 * a run of touch pointer events dispatched in the page (Playwright has no
 * touch drag); how the browser hands a real finger over (scrolling,
 * `pointercancel`) is the device's to check. The thresholds (a quarter of
 * the height, a flick, a swipe up) are unit-tested (sheetSwipe.test.ts).
 */
test.use({ hasTouch: true, viewport: { height: 844, width: 390 } });

/** Swipes from the middle of `from` by `dy` px, one move per frame */
const swipe = (from: Locator, dy: number) =>
  from.evaluate(async (element, distance) => {
    const box = element.getBoundingClientRect();
    const x = box.left + box.width / 2;
    const y = box.top + box.height / 2;
    const init = (clientY: number) => ({
      bubbles: true,
      cancelable: true,
      clientX: x,
      clientY,
      isPrimary: true,
      pointerId: 7,
      pointerType: 'touch',
    });
    element.dispatchEvent(new PointerEvent('pointerdown', init(y)));
    for (let step = 1; step <= 20; step += 1) {
      await new Promise((resolve) => requestAnimationFrame(resolve));
      element.dispatchEvent(
        new PointerEvent('pointermove', init(y + (distance * step) / 20)),
      );
    }
    element.dispatchEvent(new PointerEvent('pointerup', init(y + distance)));
  }, dy);

const PANEL =
  'dialog[open] > div:not([data-dialog-backdrop]):not([data-edge-tint])';

/**
 * The open sheet's entry has played: its panel holds its place and its look
 * (a swipe that starts mid-entry fights the entry's motion)
 */
const entered = (page: Page) =>
  untilStable(
    () =>
      page.evaluate((css) => {
        const node = document.querySelector(css);
        if (!node) {
          return null;
        }
        const { top, height } = node.getBoundingClientRect();
        return [
          Math.round(top),
          Math.round(height),
          getComputedStyle(node).opacity,
          getComputedStyle(node).transform,
        ];
      }, PANEL),
    { message: 'the sheet has come in' },
  );

const openRemote = async (page: Page) => {
  const tile = page.locator('[data-slot="library-grid"] ul > li').first();
  await tile.getByRole('button', { name: /^More actions for/ }).tap();
  const sheet = page.getByRole('dialog');
  await expect(sheet).toBeVisible();
  await entered(page);
  return sheet;
};

/** The ⋯ sheet's grab handle: the top of the panel */
const handle = (sheet: Locator) => sheet.locator('span[aria-hidden]').first();

test('the ⋯ sheet swipes down to close, and opens again in place', async ({
  context,
  page,
}) => {
  await signInAs(context, 'alex');
  await page.goto('/u/alex/library/watchlist');
  const sheet = await openRemote(page);
  const height =
    (await handle(sheet).evaluate(
      (node) => node.parentElement?.getBoundingClientRect().height,
    )) ?? 0;
  await swipe(handle(sheet), Math.round(height * 0.4));
  await expect(page.getByRole('dialog')).toHaveCount(0);

  const again = await openRemote(page);
  await expect
    .poll(() =>
      page.evaluate(
        (css) =>
          (document.querySelector(css) as HTMLElement | null)?.style.translate,
        PANEL,
      ),
    )
    .toBe('');
  await expect(again.getByRole('menu')).toBeInViewport();
});

// A Remote taller than the screen (Season, This series and Admin on a short
// phone) filled it from the top: read as a full-screen panel, it neither
// swiped nor scrolled, and its last keys sat under the browser's bar
test('a ⋯ sheet taller than the screen stays a sheet: it scrolls and swipes', async ({
  context,
  page,
}) => {
  await page.setViewportSize({ height: 420, width: 390 });
  await signInAs(context, 'alex');
  await page.goto('/u/alex/library/watchlist');
  const sheet = await openRemote(page);
  const fit = await page.evaluate((css) => {
    const node = document.querySelector<HTMLElement>(css);
    return (
      node && {
        scrolls: node.scrollHeight > node.clientHeight,
        top: node.offsetTop,
      }
    );
  }, PANEL);
  expect(fit?.top).toBeGreaterThan(0);
  expect(fit?.scrolls).toBe(true);
  await swipe(handle(sheet), 200);
  await expect(page.getByRole('dialog')).toHaveCount(0);
});

// Between 640 and 768px the phone layout draws the ⋯ as a bottom sheet, but
// the sheet's swipe was set for below 640 only: a big phone's sheet stayed put
test('the ⋯ sheet swipes on a big phone too (700px wide)', async ({
  context,
  page,
}) => {
  await page.setViewportSize({ height: 900, width: 700 });
  await signInAs(context, 'alex');
  await page.goto('/u/alex/library/watchlist');
  const sheet = await openRemote(page);
  await swipe(handle(sheet), 200);
  await expect(page.getByRole('dialog')).toHaveCount(0);
});
