import { expect, type Page, test } from '@playwright/test';

import { routeImages } from './helpers/png';
import { spotlightDot } from './helpers/spotlightDots';

/**
 * Home's spotlight on a production build, signed out: the slide opens its
 * show (the logo or title, the artwork; the dots keep their own job), and
 * the slideshow holds while the reader is elsewhere. The dots, the pause
 * and the logo's held box are unit-tested (`spotlight/Dots.test.tsx`,
 * `lib/autoAdvance/useAutoAdvance.test.tsx`, `spotlight/SlideBody.test.tsx`).
 */

test.use({ viewport: { height: 900, width: 1440 } });

test.beforeEach(async ({ context }) => {
  await routeImages(context);
});

const spotlight = (page: Page) =>
  page.getByRole('region', { name: 'Trending spotlight' });
const slide = (page: Page, n: number) =>
  spotlight(page).getByRole('group', { name: new RegExp(`^${n} of 10: `) });

test('a slide opens its show from the logo, by click or Enter, and from the artwork; a dot only switches the slide', async ({
  page,
}) => {
  await page.goto('/');
  const link = slide(page, 1).getByRole('link', { name: 'Pluribus' });
  await expect(link).toHaveAttribute('href', '/225171/pluribus');
  await link.click();
  await expect(page).toHaveURL(/\/225171\/pluribus$/);

  await page.goto('/');
  await link.focus();
  await expect(link).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/225171\/pluribus$/);

  await page.goto('/');
  // no buttons on a slide: the spotlight is for finding a show
  await expect(slide(page, 1).getByRole('button')).toHaveCount(0);
  // a dot switches the slide, and stays on Home
  await spotlightDot(page, 3).click();
  await expect(slide(page, 3)).toBeVisible();
  await expect(page).toHaveURL(/\/$/);
  // an empty part of the artwork (right of the text, above the dots)
  await page.mouse.click(1000, 300);
  await expect(page).not.toHaveURL(/\/$/);
});

/** The current slide ("1 of 10: Pluribus", the dots' value) */
const currentSlide = (page: Page) =>
  page.evaluate(() =>
    document
      .querySelector('[data-slot="spotlight"] [role="slider"]')
      ?.getAttribute('aria-valuetext'),
  );

/**
 * The active dot's countdown (one finite animation per slide, its end
 * advances the slide; paused, it freezes). Seeks it to 100ms before its end:
 * one that runs advances from there, without waiting out the slide's 8s.
 * Its length is the duration the animation reports.
 */
const nearTheEnd = (page: Page) =>
  page.evaluate(() => {
    const running = document
      .getAnimations()
      .filter(
        (animation) =>
          animation instanceof CSSAnimation &&
          animation.animationName.includes('spotlight-countdown'),
      );
    for (const animation of running) {
      const duration = Number(animation.effect?.getComputedTiming().duration);
      animation.currentTime = duration - 100;
    }
  });

/**
 * The page has hydrated: the current dot's pill carries its countdown
 * (before that it is a static fill). `load` can come first on a slow
 * machine, and a check made before it finds no countdown to seek.
 */
const countdownReady = (page: Page) =>
  expect
    .poll(() =>
      page.evaluate(
        () =>
          document
            .getAnimations()
            .filter(
              (animation) =>
                animation instanceof CSSAnimation &&
                animation.animationName.includes('spotlight-countdown'),
            ).length,
      ),
    )
    .toBe(1);

/**
 * The slideshow is held: its countdown is paused. The hold lands a frame or
 * more after its cause (an observer, a dialog opening; later on a slow
 * machine), so this waits for that state.
 */
async function expectHolds(page: Page) {
  await expect
    .poll(() =>
      page.evaluate(() =>
        document
          .getAnimations()
          .filter(
            (animation) =>
              animation instanceof CSSAnimation &&
              animation.animationName.includes('spotlight-countdown'),
          )
          .map((animation) => animation.playState),
      ),
    )
    .toEqual(['paused']);
  return currentSlide(page);
}

/** Back from elsewhere it runs again: seeked to its end, it advances */
const expectRuns = (page: Page, before: string | null | undefined) =>
  expect
    .poll(async () => {
      await nearTheEnd(page);
      return currentSlide(page);
    })
    .not.toBe(before);

// The slideshow kept changing the page colour while the owner read below
// it (7ebe49b61 on redesign-local-history)
test('it holds while the reader is elsewhere, scrolled away or under search; back, it runs', async ({
  page,
}) => {
  test.setTimeout(60_000);
  await page.goto('/');
  await page.waitForLoadState('load');
  await countdownReady(page);

  await page.evaluate(() => window.scrollTo(0, 1800));
  const scrolled = await expectHolds(page);
  await page.evaluate(() => window.scrollTo(0, 0));
  // back in view the line restarts: it runs, so its end advances
  await expectRuns(page, scrolled);

  await page.getByRole('button', { name: 'Search' }).first().click();
  await expect(page.getByRole('dialog')).toBeVisible();
  const searched = await expectHolds(page);
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expectRuns(page, searched);
});
