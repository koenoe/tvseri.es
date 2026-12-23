import { instant } from './helpers/instant';
import { afterRelease } from './helpers/instantRelease';
import { expect, type Page, test } from './helpers/test';

/**
 * `instant()` gates dynamic data: what is asserted inside the callback must be
 * in the static shell. One focused test per route and entry point.
 */
test.describe('home (/)', () => {
  /**
   * The whole first screen is static and on the CDN: the
   * spotlight and the rows are `use cache` content prerendered into the
   * static shell (the e2e build runs against the stub API), so they are
   * there under the lock; only the signed-in touches stream.
   */
  const expectShell = async (page: Page) => {
    await expect(
      page.getByRole('region', { name: 'Trending spotlight' }),
    ).toBeVisible();
    await expect(
      page.getByRole('heading', { level: 2, name: /^Top Picks for / }),
    ).toBeVisible();
    await expect(
      page.getByRole('link', { name: /Severance/ }).first(),
    ).toBeVisible();
    await expect(
      page.getByRole('heading', { level: 2, name: 'One season in stills' }),
    ).toBeVisible();
    await expect(
      page.getByRole('heading', { level: 2, name: 'New this week' }),
    ).toBeVisible();
  };

  test('is instant on an initial page load', async ({ page, baseURL }) => {
    await instant(
      page,
      async () => {
        await page.goto('/');
        await expectShell(page);
        await expect(
          page.getByRole('img', { name: 'tvseri.es' }).first(),
        ).toBeVisible();
        // the header and footer are in the shell too
        await expect(page.getByRole('banner')).toBeVisible();
        await expect(
          page.getByRole('link', { name: 'tvseri.es home' }),
        ).toBeVisible();
        await expect(
          page.getByRole('button', { name: 'Search' }),
        ).toBeVisible();
        await expect(page.getByRole('button', { name: 'Menu' })).toBeVisible();
        await expect(page.getByRole('contentinfo')).toBeVisible();
        await expect(page.getByRole('link', { name: 'TMDB' })).toBeVisible();
        // the spotlight's dots, and signed out the marking controls are in
        // the shell: the Premieres tickets' Watchlist
        await expect(
          page.getByRole('slider', { name: 'Trending series' }),
        ).toBeVisible();
        await expect(
          page
            .locator('[data-slot="premieres"]')
            .getByRole('button', {
              name: /^Watchlist: add .+ to your watchlist$/,
            })
            .first(),
        ).toBeAttached();
      },
      { baseURL },
    );
  });

  test('is instant on a client navigation from another page', async ({
    page,
  }) => {
    await page.goto('/discover');
    const home = page.getByRole('link', { name: 'tvseri.es home' });
    await expect(home).toBeVisible();
    await instant(page, async () => {
      await home.click();
      await page.waitForURL((url) => url.pathname === '/');
      await expectShell(page);
    });
  });
});

test.describe('show page (/{id}/{slug})', () => {
  const actions = (page: Page) =>
    page.getByRole('button', { name: 'More actions for The Bear' });

  test('is instant on an initial page load', async ({ page, baseURL }) => {
    await instant(
      page,
      async () => {
        await page.goto('/136315/the-bear');
        await expect(page.getByTestId('route-show')).toBeVisible();
        await expect(
          page.getByRole('heading', { level: 1, name: 'The Bear' }),
        ).toBeVisible();
        await expect(page.getByText('Created by:')).toBeVisible();
        await expect(
          page.getByRole('heading', { name: 'Information' }),
        ).toBeVisible();
        // The episodes section's first row (the signed-out default season)
        // is shared content: in the static shell.
        await expect(
          page.locator('[data-episode-tile="S01E01"]').first(),
        ).toBeVisible();
        // The viewer's controls are a hole: not in the static shell (signed
        // out they are the actions; the progress line never draws)
        await expect(actions(page)).toHaveCount(0);
      },
      { baseURL },
    );
    await expect(actions(page).first()).toBeVisible({
      timeout: afterRelease(),
    });
  });

  test('is instant on a client navigation from another show', async ({
    page,
  }) => {
    // The stub's Breaking Bad recommends The Bear (fixtures/show-hero.ts).
    await page.goto('/1396/breaking-bad');
    const poster = page.getByRole('link', { name: 'The Bear' });
    await poster.scrollIntoViewIfNeeded();
    await expect(poster).toBeVisible();
    // A default <Link> prefetches the App Shell shared by every show (no
    // per-link prefetch), so the click shows the header and the
    // show's skeleton at once; the show itself streams in after.
    await instant(page, async () => {
      await poster.click();
      await page.waitForURL((url) => url.pathname === '/136315/the-bear');
      await expect(page.getByRole('banner')).toBeVisible();
      await expect(page.getByTestId('show-skeleton')).toBeVisible();
      await expect(
        page.getByRole('heading', { level: 1, name: 'The Bear' }),
      ).toHaveCount(0);
    });
    await expect(
      page.getByRole('heading', { level: 1, name: 'The Bear' }),
    ).toBeVisible({ timeout: afterRelease() });
  });
});
