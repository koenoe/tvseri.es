import { instant } from '@next/playwright';
import { expect, type Page, test } from '@playwright/test';

import { open } from './helpers';
import { afterRelease } from './helpers/instantRelease';
import { fontsSettled, pageSettled, phoneScrollbars } from './helpers/viewport';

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

  // the region line once made the page run a function on every view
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

  // A fixed squeeze once hid half of 20's 0 behind its poster. numeralFit's
  // unit test checks its own model (Inter 800's digit table, −0.05em
  // tracking); this measures the rendered font's ink. A numeral may run
  // behind its poster only as far as the tuck: 36 of a 290 tile for one
  // digit, 40 for two (under a third of the last digit); on a phone the
  // poster is bigger (72% of the tile, not 62%) and covers that much more of
  // the numeral, the tighter case
  test("keeps every numeral's digits in view on a phone", async ({ page }) => {
    await page.setViewportSize({ height: 900, width: 390 });
    await phoneScrollbars(page, 390);
    await open(page, '/discover');
    // the row is streamed in after the shell: measure the one that stays
    // (scrolling the shell's copy found it replaced mid-scroll on a slow runner)
    await pageSettled(page);
    const row = page.getByRole('region', { name: 'All-time favourites' });
    await row.scrollIntoViewIfNeeded();
    await fontsSettled(page);
    const hidden = await row.locator('ol').evaluate((list) => {
      const canvas = document.createElement('canvas').getContext('2d')!;
      return [...list.children].map((item) => {
        const numeral = item.querySelector('[aria-hidden="true"]')!;
        const link = item.querySelector('a')!;
        const poster = link.getBoundingClientRect();
        const share =
          Number.parseFloat(
            getComputedStyle(link).getPropertyValue('--ranked-poster'),
          ) || 180 / 290;
        const box = numeral.getBoundingClientRect();
        const text = numeral.textContent ?? '';
        const style = getComputedStyle(numeral);
        let inkEnd = box.right;
        if (text.length > 1) {
          // two digits are proportional figures: the canvas measures their ink
          canvas.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
          canvas.letterSpacing = style.letterSpacing;
          const metrics = canvas.measureText(text);
          const scale = box.width / (numeral as HTMLElement).offsetWidth;
          inkEnd =
            box.right -
            (metrics.width - metrics.actualBoundingBoxRight) * scale;
        }
        // the poster is its share of the row's tile (a two-digit tile is wider)
        const rowTile = poster.width / share;
        const grown = (share - 180 / 290) * rowTile;
        const allowed =
          ((text.length > 1 ? 40 : 36) / 290) * rowTile + grown + 2;
        return { allowed, behind: inkEnd - poster.left, text };
      });
    });
    expect(hidden).toHaveLength(20);
    for (const { allowed, behind, text } of hidden) {
      expect(behind, `numeral ${text}`).toBeLessThanOrEqual(allowed);
    }
  });
});
