import { signInAs } from './helpers/session';
import { expect, type Page, test } from './helpers/test';

/**
 * History by source (HS Final 3) on a production build. The
 * stub's alex: Dexter and Black Doves from the Netflix sync, Wednesday a
 * mixed run (Plex, then marked here), Severance marked here
 * (`fixtures/user-profile/sources.ts`). A month the source never touched:
 * filterZero.test.ts and DiaryFilter.test.tsx.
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
});
