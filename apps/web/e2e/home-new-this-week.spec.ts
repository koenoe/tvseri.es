import { expect, type Page, test } from '@playwright/test';

import { signInAs } from './helpers/session';

/**
 * Home's "New this week" (stub: `fixtures/home/newThisWeek.ts`). Which shows
 * it draws and in what order is the plan's (`data/home.test.ts`).
 */

const ROW = '[data-slot="new-this-week"]';

/**
 * The row on screen: the shared one stays in the shell (hidden signed in)
 * until the request's own streams in over it
 */
const shownRow = (page: Page) => page.locator(ROW).filter({ visible: true });

test('a tile opens the show', async ({ page }) => {
  await page.goto('/');
  const lead = shownRow(page).getByRole('link', {
    name: /Life’s Still Unfair/,
  });
  await lead.scrollIntoViewIfNeeded();
  await lead.click();
  await expect(page).toHaveURL(/\/940001\//);
});

// Signed in, Home holds each shared row twice (the shared copy hidden): with
// one id for both, the arrows measured the hidden copy and never showed
// (a24f1a433)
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
