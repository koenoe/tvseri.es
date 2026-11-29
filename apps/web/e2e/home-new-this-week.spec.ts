import { expect, type Page, test } from '@playwright/test';

import { signInAs } from './helpers/session';
import { clientSize, phoneScrollbars } from './helpers/viewport';

/**
 * Home's "New this week" (stub: `fixtures/home/newThisWeek.ts`): after the
 * feature of the day and before Premieres ("out now", then "coming"),
 * signed out and signed in; the spotlight's shows left out; a wide lead on
 * its backdrop, as tall as the posters after it.
 */

const ROW = '[data-slot="new-this-week"]';

/**
 * The row on screen: the shared one stays in the shell (hidden signed in)
 * until the request's own streams in over it
 */
const shownRow = (page: Page) => page.locator(ROW).filter({ visible: true });

/**
 * The shared sections around the row on screen, in page order (signed in,
 * the shared rows stay hidden in the shell until the viewer's own stream in)
 */
const sectionOrder = (page: Page) =>
  page.evaluate(() =>
    [...document.querySelectorAll('[data-slot]')]
      .filter((element) => element.getClientRects().length > 0)
      .map((element) => element.getAttribute('data-slot') ?? '')
      .filter((name) =>
        ['feature', 'new-this-week', 'premieres', 'toy'].includes(name),
      ),
  );

const NEIGHBOURS = ['feature', 'new-this-week', 'premieres'];

test('sits between the feature and Premieres, signed out', async ({ page }) => {
  await page.goto('/');
  await expect(shownRow(page)).toBeVisible();
  const order = await sectionOrder(page);
  expect(order.filter((name) => NEIGHBOURS.includes(name))).toEqual(NEIGHBOURS);
});

test('sits between the feature and Premieres, signed in', async ({
  context,
  page,
}) => {
  await signInAs(context, 'alex');
  await page.goto('/');
  // each of the viewer's rows streams in over its own placeholder
  await expect
    .poll(async () =>
      (await sectionOrder(page)).filter((name) => NEIGHBOURS.includes(name)),
    )
    .toEqual(NEIGHBOURS);
});

test('leaves out the spotlight’s shows and leads with the most popular', async ({
  page,
}) => {
  await page.goto('/');
  const row = shownRow(page);
  await expect(
    row.getByRole('heading', { level: 2, name: 'New this week' }),
  ).toBeVisible();
  // Pluribus premiered this week too, but the spotlight shows it
  await expect(row.getByRole('link', { name: /Pluribus/ })).toHaveCount(0);
  const tiles = row.locator('#new-this-week-rail > li');
  await expect(tiles.first()).toContainText('#1 this week');
  await expect(tiles.first()).toContainText('Comedy');
});

test('a tile opens the show', async ({ page }) => {
  await page.goto('/');
  const lead = shownRow(page).getByRole('link', {
    name: /Life’s Still Unfair/,
  });
  await lead.scrollIntoViewIfNeeded();
  await lead.click();
  await expect(page).toHaveURL(/\/940001\//);
});

test('on a phone the lead is as tall as the posters, and the next one peeks', async ({
  page,
}) => {
  await page.setViewportSize({ height: 844, width: 390 });
  await phoneScrollbars(page, 390);
  await page.goto('/');
  const tiles = shownRow(page).locator('#new-this-week-rail > li');
  await tiles.first().scrollIntoViewIfNeeded();
  const lead = await tiles.nth(0).locator('a').first().boundingBox();
  const poster = await tiles.nth(1).locator('a').first().boundingBox();
  expect(lead && poster).toBeTruthy();
  expect(Math.abs(lead!.height - poster!.height)).toBeLessThanOrEqual(1);
  const room = (await clientSize(page)).width;
  // about 85% of the room, the next poster in view at the edge
  expect(lead!.width / room).toBeGreaterThan(0.8);
  expect(lead!.width / room).toBeLessThan(0.9);
  expect(poster!.x).toBeLessThanOrEqual(room - 12);
  const scroll = await page.evaluate(
    () => document.documentElement.scrollWidth,
  );
  expect(scroll).toBeLessThanOrEqual(room);
});

// Signed in, Home holds each shared row twice (the shared copy hidden): with
// one id for both, the arrows measured the hidden copy and never showed
test('signed in, every id on Home is unique and the shared rows get their arrows', async ({
  context,
  page,
}) => {
  await page.setViewportSize({ height: 900, width: 1440 });
  await signInAs(context, 'alex');
  await page.goto('/');
  const row = shownRow(page);
  await expect(
    row.getByRole('heading', { name: 'New this week' }),
  ).toBeVisible();
  await expect(
    row.getByRole('button', { name: 'Next: New this week' }),
  ).toBeVisible();
  const repeated = await page.evaluate(() => {
    const seen = new Map<string, number>();
    for (const { id } of document.querySelectorAll('[id]')) {
      seen.set(id, (seen.get(id) ?? 0) + 1);
    }
    return [...seen].filter(([, count]) => count > 1).map(([id]) => id);
  });
  expect(repeated).toEqual([]);
});
