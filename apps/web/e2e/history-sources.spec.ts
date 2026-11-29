import { expect, type Page, test } from '@playwright/test';

import { signInAs } from './helpers/session';

/**
 * History by source (HS Final 3, HS States 5) on a production build. The
 * stub's alex: Dexter and Black Doves from the Netflix sync, Wednesday a
 * mixed run (Plex, then marked here), Severance marked here
 * (`fixtures/user-profile/sources.ts`). The heavy profile: a fifth of its
 * shows per source, nothing at all in February 2025.
 */

const diary = (page: Page) => page.locator('[data-diary]');
/** The line over the diary while one source shows */
const status = (page: Page) => diary(page).locator('p', { hasText: 'Showing' });
const cameFrom = (page: Page) =>
  page.getByRole('complementary').getByRole('region', { name: 'Came from' });

test.describe('History by source on a desktop', () => {
  test.use({ viewport: { height: 900, width: 1440 } });

  test('Came from shows one source’s watches; Show everything clears it', async ({
    context,
    page,
  }) => {
    await signInAs(context, 'alex');
    await page.goto('/u/alex/history');
    const dexter = diary(page).locator('[data-diary-row]', {
      hasText: 'Dexter',
    });
    // the owner's tag, by the runtime, goes to the service's card
    await expect(
      dexter.getByRole('link', {
        name: 'Netflix sync: open Netflix in Connected apps',
      }),
    ).toHaveAttribute('href', '/settings/connected-apps?app=netflix');
    await expect(diary(page).getByText('Wednesday').first()).toBeVisible();

    await cameFrom(page)
      .getByRole('button', { name: /^Came from: Everything/ })
      .click();
    await cameFrom(page)
      .getByRole('link', { name: /^Netflix sync, \d+ episodes?$/ })
      .click();
    await expect(page).toHaveURL(/\/u\/alex\/history\?from=netflix-sync$/);
    await expect(status(page)).toContainText('Netflix sync');
    await expect(dexter).toBeVisible();
    await expect(diary(page).getByText('Wednesday')).toHaveCount(0);
    await expect(
      cameFrom(page).getByRole('button', { name: /^Came from: Netflix sync/ }),
    ).toBeVisible();

    await diary(page).getByRole('link', { name: 'Show everything' }).click();
    await expect(page).toHaveURL(/\/u\/alex\/history$/);
    await expect(diary(page).getByText('Wednesday').first()).toBeVisible();
    await expect(status(page)).toHaveCount(0);
  });

  test('a member sees the same sources, as plain tags', async ({
    context,
    page,
  }) => {
    await signInAs(context, 'rae');
    await page.goto('/u/alex/history');
    const dexter = diary(page).locator('[data-diary-row]', {
      hasText: 'Dexter',
    });
    await expect(dexter.getByText('Netflix sync')).toBeVisible();
    await expect(
      page.getByRole('link', { name: /in Connected apps$/ }),
    ).toHaveCount(0);
    await expect(cameFrom(page)).toBeVisible();
  });

  test('a jump to a month the source never touched says so and points on', async ({
    context,
    page,
  }) => {
    await signInAs(context, 'alex');
    await page.goto('/u/marathonwatcher-2026/history?month=2025-02&from=plex');
    await expect(
      diary(page).getByText('Nothing from Plex in February 2025'),
    ).toBeVisible();
    await expect(
      diary(page).getByText('The next month with some is January 2025.'),
    ).toBeVisible();
    await diary(page)
      .getByRole('link', { name: /Go to the next month with some/ })
      .click();
    await expect(page).toHaveURL(/month=2025-01&from=plex/);
    await expect(
      diary(page).locator('section[data-month]').first(),
    ).toHaveAttribute('data-month', '2025-01');
  });
});
