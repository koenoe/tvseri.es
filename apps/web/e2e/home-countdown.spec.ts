import { expect, type Locator, type Page, test } from '@playwright/test';

import { routeImages } from './helpers/png';
import { nextFrames } from './helpers/viewport';

/**
 * The Countdown on `/dev/home`'s
 * fixture (`#feature-countdown`: The White Lotus in 3 days, Barry without a
 * logo in 5, a long title in 18): the label inside the card, three dots
 * (`PageDots`), and a crossfade between the premieres that never lands on
 * an empty layer.
 */

test.use({ viewport: { height: 900, width: 1440 } });

test.beforeEach(async ({ context }) => {
  await routeImages(context);
});

const card = (page: Page) => page.locator('#feature-countdown');
const dots = (page: Page) =>
  card(page).getByRole('slider', { name: 'Next premieres' });
/** The nth dot as drawn (0-based): a press lands on the dot nearest it */
const dot = (page: Page, n: number) =>
  dots(page).locator(`[data-index="${n}"]`);
/** The premiere the dots are on (0-based) */
const onDot = (page: Page, n: number) =>
  expect(dots(page)).toHaveAttribute('aria-valuenow', String(n + 1));
const backdrop = (page: Page, n: number) =>
  card(page).locator(`[data-countdown-backdrop="${n}"]`);
const body = (page: Page, n: number) =>
  card(page).locator(`[data-countdown-body="${n}"]`);

/** A warmed backdrop has loaded and decoded (the switch waits for that) */
const decoded = (page: Page, n: number) =>
  expect
    .poll(() =>
      backdrop(page, n)
        .locator('img')
        .evaluate((img: HTMLImageElement) =>
          img.complete ? img.decode().then(() => true) : false,
        ),
    )
    .toBe(true);

const opacity = (layer: Locator) =>
  layer.evaluate((element) => Number(getComputedStyle(element).opacity));

/** Settled: the shown foreground opaque, the others gone and inert */
async function settledOn(page: Page, shown: number) {
  for (const n of [0, 1, 2]) {
    await expect.poll(() => opacity(body(page, n))).toBe(n === shown ? 1 : 0);
  }
  await expect(body(page, shown)).not.toHaveAttribute('inert');
}

async function open(page: Page) {
  await page.goto('/dev/home');
  await card(page).scrollIntoViewIfNeeded();
  await expect(dots(page)).toHaveAttribute('aria-valuemax', '3');
}

test('the label names the card; three dots, on the first', async ({ page }) => {
  await open(page);
  await expect(
    card(page).getByRole('heading', { level: 2, name: 'Next big premiere' }),
  ).toBeVisible();
  await expect(
    card(page).getByRole('region', { name: 'Next big premiere' }),
  ).toBeVisible();
  await onDot(page, 0);
  await expect(dots(page)).toHaveAttribute(
    'aria-valuetext',
    '1 of 3: The White Lotus, In 3 days',
  );
  // only the first backdrop is there until the dots are approached
  await expect(backdrop(page, 0)).toBeAttached();
  await expect(backdrop(page, 1)).toHaveCount(0);
  await settledOn(page, 0);
});

test('a backdrop that is not ready holds the old one until it is', async ({
  context,
  page,
}) => {
  let release: () => void = () => undefined;
  const held = new Promise<void>((resolve) => {
    release = resolve;
  });
  // registered last, so it answers first: the third backdrop waits
  await context.route('https://image.tmdb.org/**', async (route) => {
    if (route.request().url().includes('st_bd_traitors')) {
      await held;
    }
    await route.fallback();
  });
  await open(page);
  await dot(page, 2).click();
  await onDot(page, 2);
  // a window where nothing may happen: the layer must stay put
  await nextFrames(page, 30);
  // still The White Lotus: no fade to an empty layer
  expect(await opacity(body(page, 0))).toBe(1);
  expect(await opacity(body(page, 2))).toBe(0);
  release();
  await settledOn(page, 2);
});

test('quick switching settles on the last choice', async ({ page }) => {
  await open(page);
  await dot(page, 0).hover();
  await decoded(page, 1);
  await decoded(page, 2);
  await nextFrames(page, 3);
  await dot(page, 1).click();
  await dot(page, 2).click();
  await dot(page, 0).click();
  await settledOn(page, 0);
  await expect.poll(() => opacity(backdrop(page, 0))).toBe(1);
  await expect.poll(() => opacity(backdrop(page, 1))).toBe(0);
  await expect.poll(() => opacity(backdrop(page, 2))).toBe(0);
});

test('the dots work from the keyboard', async ({ page }) => {
  await open(page);
  await dots(page).focus();
  await page.keyboard.press('ArrowRight');
  await onDot(page, 1);
  await settledOn(page, 1);
  await page.keyboard.press('End');
  await settledOn(page, 2);
  await page.keyboard.press('Home');
  await settledOn(page, 0);
});
