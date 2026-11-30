import { instant } from '@next/playwright';
import { expect, type Page, test } from '@playwright/test';

import { open } from './helpers';
import { afterRelease } from './helpers/instantRelease';

/**
 * The Discover hub (`/discover`): its prerendered shell (title, lens tabs,
 * the default lens's tiles, Essentials and every other shared row) commits
 * under `instant()`. The page is fully static: the region line is a client
 * piece (`/api/region`), never in the server's HTML.
 */

const title = (page: Page) =>
  page.getByRole('heading', { level: 1, name: 'Discover' });
const lensTabs = (page: Page) =>
  page.getByRole('tablist', { name: 'Look at TV by' });
const regionLine = (page: Page) => page.getByText(/^Streaming in /);

/** The hero and the first rows, from the API, in the shell */
async function expectShell(page: Page) {
  await expect(title(page)).toBeVisible();
  await expect(lensTabs(page)).toBeVisible();
  // Duration, the default lens: its first tile
  await expect(
    page.getByRole('button', { exact: true, name: 'Complete stories' }),
  ).toBeVisible();
  const essentials = page.getByRole('region', { name: /Essentials/ });
  await expect(essentials.getByRole('listitem').first()).toBeVisible();
  await expect(
    page.getByRole('heading', { name: 'Go deeper' }).first(),
  ).toBeVisible();
}

test.describe('discover hub (/discover)', () => {
  test('is instant on an initial page load', async ({ page, baseURL }) => {
    await instant(
      page,
      async () => {
        await page.goto('/discover');
        await expectShell(page);
      },
      { baseURL },
    );
    // the stub's server has no geo header: the default region
    await expect(regionLine(page)).toHaveText(
      'Streaming in the United States',
      { timeout: afterRelease() },
    );
  });

  // the region line once made the page run a function on every view (19d6ba367)
  test('serves no region in its HTML (a static page, one for everyone)', async ({
    request,
  }) => {
    const response = await request.get('/discover');
    expect(response.headers()['x-nextjs-postponed']).toBeUndefined();
    // the pre-paint hint's script holds the words, never a line
    expect(await response.text()).not.toMatch(/Streaming in (the )?[A-Z]/);
  });

  test('is instant on a client navigation from the menu', async ({ page }) => {
    await open(page, '/');
    await page.getByRole('button', { name: 'Menu' }).click();
    const discover = page.getByRole('link', { exact: true, name: 'Discover' });
    await expect(discover).toBeVisible();
    await instant(page, async () => {
      await discover.click();
      await page.waitForURL((url) => url.pathname === '/discover');
      await expectShell(page);
    });
  });

  test('switches lenses and opens a tile in place', async ({ page }) => {
    await open(page, '/discover');
    const tabs = lensTabs(page);
    await expect(tabs.getByRole('tab', { name: 'Duration' })).toHaveAttribute(
      'aria-selected',
      'true',
    );

    await tabs.getByRole('tab', { name: 'Country' }).click();
    await expect(
      page.getByRole('link', { name: 'United Kingdom' }),
    ).toHaveAttribute('href', '/country/gb');
    await expect(
      page.getByRole('button', { name: 'Under 6 hours' }),
    ).toHaveCount(
      1, // only the weekend row's button; the Duration tiles are hidden
    );

    await tabs.getByRole('tab', { name: 'Decade' }).click();
    const tile = page.getByRole('button', { exact: true, name: '2010s' });
    await tile.click();
    await expect(tile).toHaveAttribute('aria-expanded', 'true');
    await expect(
      page.getByRole('heading', { name: '2010s' }).getByRole('link'),
    ).toHaveAttribute('href', '/decade/2010s');

    await page.getByRole('button', { name: 'Close 2010s' }).click();
    await expect(tile).toHaveAttribute('aria-expanded', 'false');
    await expect(tile).toBeFocused();
  });
});
