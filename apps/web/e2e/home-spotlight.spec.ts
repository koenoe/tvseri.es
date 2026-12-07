import { png, routeImages } from './helpers/png';
import { spotlightDot } from './helpers/spotlightDots';
import { expect, type Page, test } from './helpers/test';

/**
 * Home's spotlight on a production build, signed out: the slide opens its
 * show (the logo or title, the artwork; the dots keep their own job) and
 * its logo holds its box. The dots, the pause, what holds the slideshow
 * (scrolled away, a dialog or search open) and the logo's ratio for a
 * smaller or failed file are unit-tested (`spotlight/Dots.test.tsx`,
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
  await spotlightDot(page, 3).click();
  await expect(slide(page, 3)).toBeVisible();
  await expect(page).toHaveURL(/\/$/);
  // an empty part of the artwork (right of the text, above the dots)
  await page.mouse.click(1000, 300);
  await expect(page).not.toHaveURL(/\/$/);
});

// Safari on an iPhone Duo held open wide (about 951 × 600 under its bars):
// the stage was 788px at every desktop width, so only the rank showed at the
// screen's foot and the logo, the lines and the dots were below it
test.describe('on a short, wide screen', () => {
  test.use({ viewport: { height: 600, width: 951 } });

  test('the slide text and the dots are on the first screen', async ({
    page,
  }) => {
    await page.goto('/');
    const hook = slide(page, 1).locator('p').last();
    const dots = spotlight(page).getByRole('slider', {
      name: 'Trending series',
    });
    await expect(hook).toBeVisible();
    const fold = await page.evaluate(() => window.innerHeight);
    for (const part of [slide(page, 1), hook, dots]) {
      const box = await part.boundingBox();
      expect(box).not.toBeNull();
      expect((box?.y ?? 0) + (box?.height ?? 0)).toBeLessThanOrEqual(fold);
    }
  });
});

// The logo had no box until its file loaded: the lines above it (the text
// stands on the stage's foot) jumped when it arrived
test('the logo holds its box until it loads', async ({ page }) => {
  let release: () => void = () => undefined;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  // Pluribus's logo is 2.5 : 1 in the fixture (`titleTreatmentAspectRatio`),
  // answered as TMDB's w500 would
  await page.route(
    'https://image.tmdb.org/**/ds_pluribus_logo.png',
    async (route) => {
      await gate;
      await route.fulfill({ body: png(500, 200), contentType: 'image/png' });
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
  await expect
    .poll(() =>
      logo.evaluate(
        (image: HTMLImageElement) =>
          image.complete && image.naturalWidth === 500,
      ),
    )
    .toBe(true);
  const loaded = await logo.boundingBox();
  // the box it held is the box it loads at, and the rank line above stays
  expect(held?.width).toBeCloseTo(loaded?.width ?? 0, 0);
  expect(held?.height).toBeCloseTo(loaded?.height ?? 0, 0);
  expect(rankHeld?.y).toBeCloseTo((await rank.boundingBox())?.y ?? 0, 0);
});
