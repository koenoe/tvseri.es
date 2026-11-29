import { expect, type Page, test } from '@playwright/test';

import { png, routeImages } from './helpers/png';
import {
  pillOffers,
  spotlightDot,
  spotlightDots,
  spotlightPill,
} from './helpers/spotlightDots';
import { nextFrames, phoneScrollbars } from './helpers/viewport';

/**
 * Home's spotlight on a production build, signed out: the slide opens its
 * show (the logo or title, the artwork; the dots keep their own job), its
 * logo holds its box, the dots work from the keyboard, and the slideshow
 * holds or pauses when it should.
 */

test.beforeEach(async ({ context }) => {
  await routeImages(context);
});

const spotlight = (page: Page) =>
  page.getByRole('region', { name: 'Trending spotlight' });
const slide = (page: Page, n: number) =>
  spotlight(page).getByRole('group', { name: new RegExp(`^${n} of 10: `) });
const dot = spotlightDot;

/** The slide the dots are on (1-based) */
const onSlide = (page: Page, n: number) =>
  expect(spotlightDots(page)).toHaveAttribute('aria-valuenow', String(n));

test('the logo opens the show', async ({ page }) => {
  await page.goto('/');
  const link = slide(page, 1).getByRole('link', { name: 'Pluribus' });
  await expect(link).toHaveAttribute('href', '/225171/pluribus');
  await link.click();
  await expect(page).toHaveURL(/\/225171\/pluribus$/);
});

test('Enter on the focused logo opens the show', async ({ page }) => {
  await page.goto('/');
  const link = slide(page, 1).getByRole('link', { name: 'Pluribus' });
  await link.focus();
  await expect(link).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/225171\/pluribus$/);
});

test('the artwork opens the show; a dot switches the slide', async ({
  page,
}) => {
  await page.setViewportSize({ height: 900, width: 1440 });
  await page.goto('/');
  // no buttons on a slide: the spotlight is for finding a show
  await expect(slide(page, 1).getByRole('button')).toHaveCount(0);
  // a dot switches the slide, and stays on Home
  await dot(page, 3).click();
  await expect(slide(page, 3)).toBeVisible();
  await expect(page).toHaveURL(/\/$/);
  // an empty part of the artwork (right of the text, above the dots)
  await page.mouse.click(1000, 300);
  await expect(page).not.toHaveURL(/\/$/);
});

test('the dots are one tab stop, a slider: the arrows move it, Space pauses', async ({
  page,
}) => {
  await page.setViewportSize({ height: 900, width: 1440 });
  await page.goto('/');
  await page.waitForLoadState('load');
  await spotlightDots(page).focus();
  await page.keyboard.press('ArrowRight');
  await onSlide(page, 2);
  await expect(slide(page, 2)).toBeVisible();
  await page.keyboard.press('Space');
  await expect(pillOffers(page, 'Play')).toBeAttached();
  // Tab leaves the row in one press
  await page.keyboard.press('Tab');
  await expect(spotlightDots(page)).not.toBeFocused();
});

test('on a phone the dots take a tap anywhere on their 44px row, its foot too', async ({
  page,
}) => {
  await page.setViewportSize(PHONE);
  await page.goto('/');
  await page.waitForLoadState('load');
  const row = await spotlightDots(page).boundingBox();
  const third = await dot(page, 3).boundingBox();
  expect(row?.height).toBe(44);
  // 2px above the row's foot, which hangs past the stage over the rows
  await page.mouse.click(
    (third?.x ?? 0) + (third?.width ?? 0) / 2,
    (row?.y ?? 0) + (row?.height ?? 0) - 2,
  );
  await onSlide(page, 3);
});

test('the dots’ title waits on the first hover, then follows the pointer at once', async ({
  page,
}) => {
  await page.setViewportSize({ height: 900, width: 1440 });
  await page.goto('/');
  await page.waitForLoadState('load');
  // the row's tip wait (`tip-group`, globals.css): 300ms cold, 0s warm
  const wait = () =>
    spotlightDots(page).evaluate((row) =>
      getComputedStyle(row).getPropertyValue('--tip-wait'),
    );
  const tip = spotlightDots(page).locator(':scope > span[aria-hidden="true"]');
  expect(await wait()).toBe('0.3s');
  await dot(page, 3).hover();
  await expect.poll(wait).toBe('0s');
  await expect(tip).toBeVisible();
  await dot(page, 5).hover();
  await expect(tip).toBeVisible();
  // leaving the row makes the next hover wait again
  await page.mouse.move(10, 10);
  await expect.poll(wait).toBe('0.3s');
});

/** The current slide ("1 of 10: Pluribus", the dots' value) and the page colour */
const shown = (page: Page) =>
  page.evaluate(() => ({
    colour: getComputedStyle(
      document.querySelector('[data-home-ground]') as Element,
    ).backgroundColor,
    slide: document
      .querySelector('[data-slot="spotlight"] [role="slider"]')
      ?.getAttribute('aria-valuetext'),
  }));

/**
 * Pluribus's logo is 2.5 : 1 in the fixture (`titleTreatmentAspectRatio`),
 * answered here as a 500 × 200 file (TMDB's w500): its box is held at the
 * size it loads at, so the lines above it (the text stands on the stage's
 * foot) don't move when it arrives.
 */
const DESKTOP = { height: 900, width: 1440 } as const;
const PHONE = { height: 844, width: 390 } as const;

/** How the stub answers the logo: a file of that size, or a 404 */
type LogoFile = Readonly<{ height: number; width: number }> | 'missing';

async function logoBeforeAndAfter(
  page: Page,
  viewport: typeof DESKTOP | typeof PHONE,
  file: LogoFile = { height: 200, width: 500 },
) {
  await page.setViewportSize(viewport);
  await phoneScrollbars(page, viewport.width);
  let release: () => void = () => undefined;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route(
    'https://image.tmdb.org/**/ds_pluribus_logo.png',
    async (route) => {
      await gate;
      await (file === 'missing'
        ? route.fulfill({ status: 404 })
        : route.fulfill({
            body: png(file.width, file.height),
            contentType: 'image/png',
          }));
    },
  );
  // not the load event: it waits for the logo
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  const logo = slide(page, 1).getByRole('img', { name: 'Pluribus' });
  const rank = slide(page, 1).getByText('#1 trending this week');
  await expect(logo).toBeVisible();
  const held = await logo.boundingBox();
  const rankHeld = await rank.boundingBox();

  release();
  if (file === 'missing') {
    // a failed logo gives way to the title, in the same box
    await expect(logo).toHaveCount(0);
    const title = slide(page, 1)
      .getByRole('heading', { name: 'Pluribus' })
      .locator('span > span');
    return {
      held,
      loaded: await title.locator('..').boundingBox(),
      rankHeld,
      rankLoaded: await rank.boundingBox(),
    };
  }
  await expect
    .poll(() =>
      logo.evaluate(
        (image: HTMLImageElement, width) =>
          image.complete && image.naturalWidth === width,
        file.width,
      ),
    )
    .toBe(true);
  const loaded = await logo.boundingBox();
  const rankLoaded = await rank.boundingBox();
  return { held, loaded, rankHeld, rankLoaded };
}

test('the logo holds its box until it loads', async ({ page }) => {
  const { held, loaded, rankHeld, rankLoaded } = await logoBeforeAndAfter(
    page,
    DESKTOP,
  );
  // the box it held before is the box it loads at, in the file's 2.5 : 1
  expect(held?.width).toBeCloseTo(loaded?.width ?? 0, 0);
  expect(held?.height).toBeCloseTo(loaded?.height ?? 0, 0);
  expect((loaded?.width ?? 0) / (loaded?.height ?? 1)).toBeCloseTo(2.5, 1);
  // the text stands on the stage's foot: the rank line above the logo stays
  expect(rankHeld?.y).toBeCloseTo(rankLoaded?.y ?? 0, 0);
});

test("the logo's box stays held for a smaller file or a failed one, on a phone", async ({
  page,
}) => {
  for (const file of [{ height: 80, width: 200 }, 'missing'] as const) {
    const { held, loaded, rankHeld, rankLoaded } = await logoBeforeAndAfter(
      page,
      PHONE,
      file,
    );
    expect(loaded?.width, String(file)).toBeCloseTo(held?.width ?? 0, 0);
    expect(loaded?.height, String(file)).toBeCloseTo(held?.height ?? 0, 0);
    expect(rankLoaded?.y, String(file)).toBeCloseTo(rankHeld?.y ?? 0, 0);
    await page.unrouteAll();
  }
});

/**
 * The active dot's countdown (one finite animation per slide, its end
 * advances the slide; paused, it freezes). Seeks it to 100ms before its end
 * and returns how many there were: a slideshow that is held does not advance
 * from there, one that runs does within a frame or two, without waiting out
 * the slide's 8s. Its length is the duration the animation reports.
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
    return running.map((animation) =>
      Number(animation.effect?.getComputedTiming().duration),
    );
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
 * The slideshow is held: its countdown is seeked to the end and nothing
 * moves. The hold lands a frame or more after its cause (an observer, a
 * dialog opening; later on a slow machine): wait for the countdown to be
 * paused first, or the seek can run the slide out before the hold arrives.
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
  const before = await shown(page);
  expect(await nearTheEnd(page)).toHaveLength(1);
  await nextFrames(page, 5);
  expect(await shown(page)).toEqual(before);
  return before;
}

test.describe('the spotlight holds when the reader is elsewhere', () => {
  test.setTimeout(60_000);
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize({ height: 900, width: 1440 });
    await page.goto('/');
    await page.waitForLoadState('load');
    await countdownReady(page);
  });

  test('scrolled away: the slide and the page colour stay; back, it runs', async ({
    page,
  }) => {
    await page.evaluate(() => window.scrollTo(0, 1800));
    const before = await expectHolds(page);

    await page.evaluate(() => window.scrollTo(0, 0));
    // back in view the line restarts: it runs, so its end advances
    await expect
      .poll(async () => {
        await nearTheEnd(page);
        return (await shown(page)).slide;
      })
      .not.toBe(before.slide);
  });

  test('under search: it holds; closed, it runs', async ({ page }) => {
    await page.getByRole('button', { name: 'Search' }).first().click();
    await expect(page.getByRole('dialog')).toBeVisible();
    const before = await expectHolds(page);

    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect
      .poll(async () => {
        await nearTheEnd(page);
        return (await shown(page)).slide;
      })
      .not.toBe(before.slide);
  });
});

test.describe('a paused slideshow stays paused', () => {
  test('pressing another dot keeps it paused until the pill plays it', async ({
    page,
  }) => {
    await page.setViewportSize({ height: 900, width: 1440 });
    await page.goto('/');
    await page.waitForLoadState('load');
    // as its siblings do: a press before the countdown machine hydrates is lost
    await countdownReady(page);
    await spotlightPill(page).click();
    await dot(page, 3).click();
    await expect(slide(page, 3)).toBeVisible();
    // the new countdown is paused in fact: its animation does not progress
    const countdown = () =>
      page.evaluate(() =>
        document
          .getAnimations()
          .filter(
            (animation) =>
              animation instanceof CSSAnimation &&
              animation.animationName.includes('spotlight-countdown'),
          )
          .map((animation) => ({
            state: animation.playState,
            time: Number(animation.currentTime),
          })),
      );
    const [first] = await countdown();
    expect(first?.state).toBe('paused');
    await nextFrames(page, 30);
    expect(await countdown()).toEqual([first]);
    // seeked to its end, a paused slideshow still does not advance
    await expectHolds(page);
    await onSlide(page, 3);

    // play resumes it: the end advances
    await spotlightPill(page).click();
    await expect
      .poll(async () => {
        await nearTheEnd(page);
        return (await shown(page)).slide;
      })
      .toMatch(/^4 of 10: /);
  });
});

test.describe('auto-advance and reduced motion', () => {
  test.setTimeout(60_000);
  const open = async (page: Page) => {
    await page.setViewportSize({ height: 900, width: 1440 });
    await page.goto('/');
    await page.waitForLoadState('load');
    await countdownReady(page);
  };
  test('it advances by itself, the pill offering pause', async ({ page }) => {
    await open(page);
    await expect(pillOffers(page, 'Pause')).toBeAttached();
    const before = await shown(page);
    await expect
      .poll(async () => (await shown(page)).slide, { timeout: 11_000 })
      .not.toBe(before.slide);
  });

  test.describe('asked for', () => {
    test.use({ reducedMotion: 'reduce' });

    test('it never advances by itself: a solid pill, nothing to play; the dots still switch', async ({
      page,
    }) => {
      await page.setViewportSize({ height: 900, width: 1440 });
      await page.goto('/');
      await page.waitForLoadState('load');
      // no countdown at all, and no pause or play to press
      await onSlide(page, 1);
      await expect(pillOffers(page, 'Play')).toHaveCount(0);
      await expect(pillOffers(page, 'Pause')).toHaveCount(0);
      expect(await nearTheEnd(page)).toEqual([]);
      await spotlightPill(page).click();
      await onSlide(page, 1);

      await dot(page, 3).click();
      await onSlide(page, 3);
      await expect(slide(page, 3)).toBeVisible();
    });
  });
});
