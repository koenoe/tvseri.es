import { instant } from './helpers/instant';
import { afterRelease } from './helpers/instantRelease';
import { signInAs } from './helpers/session';
import { expect, type Page, test } from './helpers/test';

/**
 * Signed in as `alex`. Read-only except where a test says so (each test has its
 * own stub namespace).
 */

/** Shelf placeholders that would mean a switch remounted the shelves */
const SHELF_GHOSTS =
  '[data-placeholder="shelf-nav"], [data-placeholder="shelf-chips"]';

/**
 * Marks the shelves' node (`slot`) and the identity, and records any shelf
 * placeholder that mounts from now on
 */
const watchShelves = (page: Page, slot: string) =>
  page.evaluate(
    ({ ghosts, slot }) => {
      const state = window as unknown as { ghosts: string[] };
      state.ghosts = [];
      document
        .querySelector(`[data-slot="${slot}"]`)
        ?.setAttribute('data-kept', '');
      document
        .querySelector('[data-slot="profile-identity"]')
        ?.setAttribute('data-kept', '');
      new MutationObserver((records) => {
        for (const record of records) {
          for (const node of record.addedNodes) {
            if (
              node instanceof Element &&
              (node.matches(ghosts) || node.querySelector(ghosts))
            ) {
              state.ghosts.push(node.outerHTML.slice(0, 80));
            }
          }
        }
      }).observe(document.body, { childList: true, subtree: true });
    },
    { ghosts: SHELF_GHOSTS, slot },
  );

/** The shelves and the identity are the nodes marked, and no ghost came */
async function expectShelvesKept(page: Page, slot: string) {
  await expect(page.locator(`[data-slot="${slot}"][data-kept]`)).toHaveCount(1);
  await expect(
    page.locator('[data-slot="profile-identity"][data-kept]'),
  ).toHaveCount(1);
  expect(
    await page.evaluate(
      () => (window as unknown as { ghosts: string[] }).ghosts,
    ),
  ).toEqual([]);
}

const grid = (page: Page) => page.locator('[data-slot="library-grid"]');
const tiles = (page: Page) => grid(page).locator('ul > li');
// textContent, not innerText: a tile is `content-visibility: auto`, and its
// innerText reads empty until the browser's next frame after it lands
const tileTitles = (page: Page) =>
  tiles(page).locator('a span.truncate:first-child').allTextContents();

test.describe('the Library, yours', () => {
  test.beforeEach(async ({ page }) => {
    await signInAs(page.context(), 'alex');
  });

  // each shelf is its own static route
  for (const { description, name, shelf } of [
    {
      description: 'Saved and not started.',
      name: 'Watchlist',
      shelf: 'watchlist',
    },
    {
      description: 'Series you’ve caught up on that are still running.',
      name: 'Up to date',
      shelf: 'up-to-date',
    },
  ]) {
    test(`a shelf is instant on a hard load: header, toolbar and 24 ghosts (${shelf})`, async ({
      baseURL,
      page,
    }) => {
      await instant(
        page,
        async () => {
          await page.goto(`/u/alex/library/${shelf}`);
          await expect(
            page.getByRole('heading', { level: 2, name }),
          ).toBeVisible();
          await expect(
            page.getByText(description, { exact: false }),
          ).toBeVisible();
          await expect(
            page.locator('[data-placeholder="library-grid"] li'),
          ).toHaveCount(24);
        },
        { baseURL },
      );
      await expect(tiles(page).first()).toBeVisible({
        timeout: afterRelease(),
      });
    });
  }

  // `/library` resolves its shelf in the stream; the shell draws yours
  // (Watching) before the first paint
  test('the Library is instant on a hard load: your default shelf’s header and ghosts', async ({
    baseURL,
    page,
  }) => {
    await instant(
      page,
      async () => {
        await page.goto('/u/alex/library');
        await expect(
          page.getByRole('heading', { level: 2, name: 'Watching' }),
        ).toBeVisible();
        // both variants are in the shell; yours shows
        await expect(
          page.locator('[data-placeholder="library-grid"] li:visible'),
        ).toHaveCount(24);
        await expect(tiles(page)).toHaveCount(0);
      },
      { baseURL },
    );
    await expect(tiles(page).first()).toBeVisible({ timeout: afterRelease() });
  });

  test('the Library tab is instant from the overview', async ({ page }) => {
    await page.goto('/u/alex');
    await expect(page.getByRole('heading', { name: 'Up next' })).toBeVisible();
    await instant(page, async () => {
      await page
        .getByRole('navigation', { name: 'Profile' })
        .getByRole('link', { name: 'Library' })
        .click();
      await page.waitForURL('**/u/alex/library');
      await expect(
        page.getByRole('heading', { level: 2, name: 'Watching' }),
      ).toBeVisible();
    });
    await expect(tiles(page).first()).toBeVisible({ timeout: afterRelease() });
  });

  // The shelves are the Library's layouts (the sidebar's `@aside/library`),
  // so a switch keeps them and the identity mounted, with no placeholder;
  // the new shelf opens at the top of the page, the page scrolled or not
  test('switches shelves from the sidebar, keeping the frame, at the top', async ({
    page,
  }) => {
    await page.setViewportSize({ height: 900, width: 1440 });
    await page.goto('/u/alex/library/watching');
    await expect(tiles(page).first()).toBeVisible();
    await expect(page.locator('html')).toHaveAttribute('data-search-ready', '');
    await page.evaluate(() =>
      window.scrollTo({ behavior: 'instant', top: 800 }),
    );
    expect(await page.evaluate(() => window.scrollY)).toBeGreaterThan(0);
    await watchShelves(page, 'shelf-nav');
    // the shelf's header is its page's shell
    await instant(page, async () => {
      await page
        .getByRole('navigation', { name: 'Shelves' })
        .getByRole('link', { name: /Finished/ })
        .click();
      await page.waitForURL('**/u/alex/library/finished');
      await expect(
        page.getByRole('heading', { level: 2, name: 'Finished' }),
      ).toBeVisible();
    });
    await expectShelvesKept(page, 'shelf-nav');
    expect(await page.evaluate(() => window.scrollY)).toBe(0);
  });

  test('A–Z shows the rail; a letter jumps and the row above loads the rest', async ({
    page,
  }) => {
    await page.setViewportSize({ height: 900, width: 1440 });
    await signInAs(page.context(), 'marathonwatcher-2026');
    await page.goto('/u/marathonwatcher-2026/library/finished?sort=az');
    const rail = page.getByRole('navigation', { name: 'Jump to a letter' });
    await expect(rail).toBeVisible();
    await rail.getByRole('link', { name: 'Jump to P' }).click();
    await page.waitForURL('**/library/finished?from=p&sort=az');
    const load = page.getByRole('button', { name: /· load$/ });
    await expect(load).toBeVisible();
    await expect(tiles(page).first()).toBeVisible();
    const anchorTitle = (await tileTitles(page))[0] ?? '';
    expect(anchorTitle).not.toBe('');
    await load.click();
    await expect
      .poll(async () => (await tileTitles(page))[0])
      .not.toBe(anchorTitle);
  });
});

test.describe('someone else’s Library', () => {
  test.beforeEach(async ({ page }) => {
    await signInAs(page.context(), 'alex');
  });

  test('opens on Favourites; New to you narrows it and + saves one to yours; no Stopped at 0', async ({
    page,
  }) => {
    await page.goto('/u/juno/library');
    await expect(
      page.getByRole('heading', { level: 2, name: 'Favourites' }),
    ).toBeVisible();
    await expect(
      page.getByText('juno’s favourites. The green ones'),
    ).toBeVisible();
    await expect(
      page.getByRole('navigation', { name: 'Shelves' }).getByText('Stopped'),
    ).toHaveCount(0);
    await expect(
      grid(page).getByText('New to you', { exact: true }).first(),
    ).toBeVisible();
    await expect(
      page.getByRole('button', { name: /^More actions for/ }),
    ).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Select' })).toHaveCount(0);

    await page.getByRole('button', { name: /^New to you/ }).click();
    // the default shelf keeps its URL: /library?with=new
    await page.waitForURL(/\/u\/juno\/library\?with=new$/);
    await expect(tiles(page).first()).toBeVisible();
    const pills = grid(page)
      .locator('[title]')
      .filter({ hasText: /^(New to you|You|On your)/ });
    await expect(pills.first()).toHaveText('New to you');
    const count = await tiles(page).count();
    await expect(
      grid(page).getByText('New to you', { exact: true }),
    ).toHaveCount(count);
    const add = grid(page)
      .getByRole('button', { name: /^Add .* to my watchlist$/ })
      .first();
    await add.click();
    await expect(
      grid(page)
        .getByRole('button', { name: /is on my watchlist$/ })
        .first(),
    ).toBeVisible();

    await page.goto('/u/juno/library/stopped');
    await expect(
      page.getByText('Nothing on juno’s Stopped shelf.'),
    ).toBeVisible();
  });

  test('Watching’s Status: Waiting to binge and Snoozed narrow it, in the URL', async ({
    page,
  }) => {
    await page.goto('/u/mira/library/watching');
    const status = page.getByRole('button', { name: /^Status/ });
    const sheet = page.getByRole('dialog', { name: 'Status' });
    await expect(tiles(page)).toHaveCount(8);
    await status.click();
    await expect(sheet.getByRole('link')).toHaveText([
      'All8',
      'Waiting to binge3',
      'Snoozed2',
    ]);

    await sheet.getByRole('link', { name: /^Waiting to binge/ }).click();
    await page.waitForURL(/\/u\/mira\/library\/watching\?filter=waiting$/);
    await expect(tiles(page)).toHaveCount(3);
    await expect(
      page.getByRole('button', { name: 'Sort: Binge day' }),
    ).toBeVisible();

    // the long or the narrow words by the tile's width: the spoken ones always
    await expect(
      tiles(page)
        .first()
        .getByText(/^Waiting to binge: all 10 out \w+ \w+ \d{1,2}$/),
    ).toBeAttached();

    await expect(status).toHaveAccessibleName('Status: Waiting to binge');
    await status.click();
    await sheet.getByRole('link', { name: /^Snoozed/ }).click();
    await page.waitForURL(/\/u\/mira\/library\/watching\?filter=snoozed$/);
    await expect(tiles(page)).toHaveCount(2);
    // "Snoozed · back Dec 30" on a wide tile, "Back Dec 30" on a narrower one
    await expect(
      tiles(page)
        .first()
        .getByText(/^Snoozed · back \w{3} \d{1,2}$/),
    ).toBeAttached();

    await status.click();
    await sheet.getByRole('link', { name: /^All/ }).click();
    await page.waitForURL(/\/u\/mira\/library\/watching$/);
    await expect(tiles(page)).toHaveCount(8);
  });

  test('shows their Stopped shelf: where each one stopped, no ⋯', async ({
    page,
  }) => {
    await page.goto('/u/oskar/library/stopped');
    await expect(
      page.getByText('oskar’s stopped series, and where each one stopped.'),
    ).toBeVisible();
    await expect(tiles(page)).toHaveCount(1);
    await expect(
      tiles(page)
        .first()
        .getByText(/^Stopped at S\d{2}E\d{2}$/),
    ).toBeAttached();
    await expect(
      page.getByRole('button', { name: /^More actions for/ }),
    ).toHaveCount(0);
    await expect(
      page.getByRole('navigation', { name: 'Shelves' }).getByText('Stopped'),
    ).toBeVisible();
  });
});

test.describe('the Library on a phone', () => {
  test.use({ viewport: { height: 844, width: 390 } });

  test.beforeEach(async ({ page }) => {
    await signInAs(page.context(), 'alex');
  });

  test('switches shelves by chip, keeping the chips mounted', async ({
    page,
  }) => {
    await page.goto('/u/alex/library/watching');
    await expect(tiles(page).first()).toBeVisible();
    await expect(page.locator('html')).toHaveAttribute('data-search-ready', '');
    await watchShelves(page, 'shelf-chips');
    await page
      .locator('[data-slot="shelf-chips"]')
      .getByRole('link', { name: /Watchlist/ })
      .click();
    await page.waitForURL('**/library/watchlist');
    await expect(tiles(page).first()).toBeVisible();
    await expectShelvesKept(page, 'shelf-chips');
  });
});
