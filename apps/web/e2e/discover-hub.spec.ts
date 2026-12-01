import { instant } from '@next/playwright';
import { expect, type Page, test } from '@playwright/test';

import { open } from './helpers';
import { afterRelease } from './helpers/instantRelease';
import { fontsSettled, pageSettled, phoneScrollbars } from './helpers/viewport';

/**
 * The Discover hub (`/discover`): its prerendered shell (the title, every
 * section's name and its tiles, the favourites, Go deeper, today's
 * Essentials in Network, the genres) commits under `instant()`. The page is
 * fully static: the region line is a client piece (`/api/region`), never in
 * the server's HTML.
 */

const title = (page: Page) =>
  page.getByRole('heading', { level: 1, name: 'Discover' });
const regionLine = (page: Page) => page.getByText(/^Streaming in /);
const section = (page: Page, name: string) =>
  page.getByRole('region', { exact: true, name });

/** The hero and every section, from the API, in the shell */
async function expectShell(page: Page) {
  await expect(title(page)).toBeVisible();
  // Duration, the first section: its doors
  await expect(
    section(page, 'Duration').getByRole('link', {
      name: /^Complete stories/,
    }),
  ).toBeVisible();
  await expect(
    page.getByRole('heading', { name: 'Go deeper' }).first(),
  ).toBeAttached();
  // today's Essentials opens Network, its posters prerendered too
  await expect(
    section(page, 'Network').getByRole('heading', { name: /Essentials/ }),
  ).toBeAttached();
  await expect(
    section(page, 'Network').getByRole('listitem').first(),
  ).toBeAttached();
  await expect(
    section(page, 'Genre')
      .getByRole('link', { name: /^Drama/ })
      .first(),
  ).toBeAttached();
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

  // nothing opens in place: every tile, row and poster is a link
  test('every door opens its own page', async ({ page }) => {
    await open(page, '/discover');
    const doors = [
      ['Duration', 'Under 6 hours', '/duration/under-6-hours'],
      ['Decade', '2010s', '/decade/2010s'],
      ['Decade', 'Before 1990', '/decade'],
      ['Country and language', 'United Kingdom', '/country/gb'],
      ['Country and language', 'Japanese', '/language/ja'],
      ['Network', 'HBO', '/network/hbo'],
      ['Network', 'All networks', '/network'],
      ['Theme', 'Dystopia', '/theme/dystopia'],
    ] as const;
    for (const [name, door, href] of doors) {
      await expect(
        section(page, name)
          // a tile's name is its own and its count's
          .getByRole('link', { name: new RegExp(`^${door}\\b`) })
          .filter({ visible: true }),
        `${name}: ${door}`,
      ).toHaveAttribute('href', href);
    }
    await section(page, 'Duration')
      .getByRole('link', { name: /^Under 6 hours/ })
      .click();
    await page.waitForURL((url) => url.pathname === '/duration/under-6-hours');
    await expect(
      page.getByRole('heading', { level: 1, name: 'Under 6 hours' }),
    ).toBeVisible();
  });

  test('a phone gets each section in its own shape', async ({ page }) => {
    await page.setViewportSize({ height: 844, width: 390 });
    await open(page, '/discover');
    // the region line shows on phones too (it once waited on a wide screen)
    await expect(regionLine(page)).toHaveText('Streaming in the United States');
    // Duration swipes, the next door cut at the screen's edge
    const duration = section(page, 'Duration').getByRole('list');
    const sideways = await duration.evaluate(
      (list) => list.scrollWidth > list.clientWidth,
    );
    expect(sideways, 'Duration scrolls sideways').toBe(true);
    // Decade opens at now: 2020s in view, Before 1990 off to the left
    const decade = section(page, 'Decade');
    await decade
      .getByRole('heading', { name: 'Decade' })
      .scrollIntoViewIfNeeded();
    await expect(decade.getByRole('link', { name: /^2020s/ })).toBeInViewport();
    await expect(
      decade.getByRole('link', { name: /^Before 1990/ }),
    ).not.toBeInViewport();
    // Country and language as two lists, Network as a strip of logos
    await expect(
      section(page, 'Country and language')
        .getByRole('link', { exact: true, name: 'All countries' })
        .filter({ visible: true }),
    ).toHaveAttribute('href', '/country');
    await expect(
      section(page, 'Network')
        .getByRole('link', { name: /^HBO\b/ })
        .filter({ visible: true }),
    ).toHaveAttribute('href', '/network/hbo');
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
