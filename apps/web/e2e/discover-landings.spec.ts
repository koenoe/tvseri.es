import { open } from './helpers';
import { instant } from './helpers/instant';
import { afterRelease } from './helpers/instantRelease';
import { prefetched } from './helpers/prefetched';
import { expect, type Page, test } from './helpers/test';

/**
 * Every genre prerenders at build (`everyLanding`): on a hard load of crime
 * the hero and first rows are in the shell. No theme prerenders: a hard load
 * paints the route's shell, the crumb and the page's placeholder, and the
 * theme streams in. A client navigation commits the route's App Shell
 * (Partial Prefetching: a link prefetches the shell every slug shares, the
 * ground and the crumb); the slug's content follows.
 */
// Cache Components keeps the page you left mounted but hidden (Activity), so
// only a visible crumb counts.
const crumb = (page: Page, kind: string) =>
  page.getByTestId('landing-crumb').filter({ hasText: kind, visible: true });
const heading = (page: Page, name: string) =>
  page.getByRole('heading', { exact: true, level: 1, name });
const firstPoster = (page: Page, row: string) =>
  page.getByRole('region', { name: row }).getByRole('listitem').first();

async function expectCrime(page: Page, timeout?: number) {
  await expect(crumb(page, 'Genres')).toBeVisible({ timeout });
  await expect(heading(page, 'Crime')).toBeVisible({ timeout });
  await expect(page.getByText('series on TMDB')).toBeVisible({ timeout });
  await expect(firstPoster(page, 'Trending in Crime')).toBeVisible({ timeout });
  await expect(
    page.getByRole('heading', { name: 'Where to start' }),
  ).toBeVisible({ timeout });
}

async function expectDystopia(page: Page, timeout?: number) {
  await expect(crumb(page, 'Themes')).toBeVisible({ timeout });
  await expect(heading(page, 'Dystopia')).toBeVisible({ timeout });
  await expect(page.getByText('Start here')).toBeVisible({ timeout });
  await expect(
    page.getByRole('link', { exact: true, name: 'Post-apocalyptic' }),
  ).toBeVisible({ timeout });
  await expect(firstPoster(page, 'The best dystopias')).toBeVisible({
    timeout,
  });
}

test.describe('genre landing (/genre/[slug])', () => {
  test('is instant on an initial page load', async ({ page, baseURL }) => {
    await instant(
      page,
      async () => {
        await page.goto('/genre/crime');
        await expectCrime(page);
      },
      { baseURL },
    );
  });

  test('is instant on a client navigation from the hub’s Genres', async ({
    page,
  }) => {
    // instant() blocks the network: the genre landings' shell must have
    // been prefetched before the tap, or there is none to commit. Every genre
    // shares it, so the first genre tile in view fetches it (the hub's
    // masonry has fifteen in view at once)
    const genreShell = prefetched(page, (path) => path.startsWith('/genre/'));
    await open(page, '/discover');
    const tile = page
      .locator('#genre a[href="/genre/crime"]')
      .filter({ visible: true });
    await tile.scrollIntoViewIfNeeded();
    await expect(tile).toBeVisible();
    await genreShell;
    await instant(page, async () => {
      await tile.click();
      await page.waitForURL((url) => url.pathname === '/genre/crime');
      await expect(crumb(page, 'Genres')).toBeVisible();
    });
    await expectCrime(page, afterRelease());
  });

  test('is instant on a client navigation to a genre’s theme', async ({
    page,
  }) => {
    await open(page, '/genre/crime');
    const chip = page.getByRole('link', { exact: true, name: 'Detectives' });
    await expect(chip).toBeVisible();
    await instant(page, async () => {
      await chip.click();
      await page.waitForURL((url) => url.pathname === '/theme/detectives');
      await expect(crumb(page, 'Themes')).toBeVisible();
    });
  });
});

test.describe('theme landing (/theme/[slug])', () => {
  test('is instant on an initial page load', async ({ page, baseURL }) => {
    await instant(
      page,
      async () => {
        await page.goto('/theme/dystopia');
        await expect(crumb(page, 'Themes')).toBeVisible();
        await expect(
          page.locator('[data-placeholder="landing-rows"]'),
        ).toBeVisible();
      },
      { baseURL },
    );
    await expectDystopia(page, afterRelease());
    const tile = page.locator('[data-slot="landing-hero"] article');
    await expect(
      tile.getByRole('button', {
        name: /^Watchlist: add .+ to your watchlist$/,
      }),
    ).toBeVisible();
    await expect(
      tile.getByRole('button', { name: /^Seen it: mark .+ as seen$/ }),
    ).toBeVisible();
  });

  test('is instant on a client navigation from the hub’s Theme', async ({
    page,
  }) => {
    await open(page, '/discover');
    const tile = page
      .locator('#theme')
      .getByRole('link', { name: /^Dystopia/ });
    await tile.scrollIntoViewIfNeeded();
    await expect(tile).toBeVisible();
    await instant(page, async () => {
      await tile.click();
      await page.waitForURL((url) => url.pathname === '/theme/dystopia');
      await expect(crumb(page, 'Themes')).toBeVisible();
    });
    await expectDystopia(page, afterRelease());
  });

  test('is instant on a client navigation between two themes', async ({
    page,
  }) => {
    await open(page, '/theme/dystopia');
    const chip = page.getByRole('link', {
      exact: true,
      name: 'Post-apocalyptic',
    });
    await expect(chip).toBeVisible();
    await instant(page, async () => {
      await chip.click();
      await page.waitForURL(
        (url) => url.pathname === '/theme/post-apocalyptic',
      );
      // the theme you came from is gone, so the crumb is the new page's
      await expect(heading(page, 'Dystopia')).toBeHidden();
      await expect(crumb(page, 'Themes')).toBeVisible();
    });
  });
});

async function expectOneSeason(page: Page, timeout?: number) {
  await expect(crumb(page, 'Duration')).toBeVisible({ timeout });
  await expect(heading(page, 'One season')).toBeVisible({ timeout });
  await expect(page.getByText('One season of about ten episodes.')).toBeVisible(
    { timeout },
  );
  await expect(firstPoster(page, 'All series')).toBeVisible({ timeout });
}

test.describe('duration landing (/duration/[slug])', () => {
  test('is instant on an initial page load', async ({ page, baseURL }) => {
    await instant(
      page,
      async () => {
        await page.goto('/duration/one-season');
        await expectOneSeason(page);
      },
      { baseURL },
    );
  });

  test('is instant on a client navigation from the hub’s Duration', async ({
    page,
  }) => {
    await open(page, '/discover');
    const door = page
      .locator('#duration')
      .getByRole('link', { name: /^One season/ });
    await expect(door).toBeVisible();
    await instant(page, async () => {
      await door.click();
      await page.waitForURL((url) => url.pathname === '/duration/one-season');
      await expect(crumb(page, 'Duration')).toBeVisible();
    });
    await expectOneSeason(page, afterRelease());
  });
});

// The shell once painted the designed ground, which the landing's own then
// replaced: the server HTML holds one ground, the landing's.
test('a landing’s ground is in its server HTML, the only one', async ({
  request,
}) => {
  const html = await (await request.get('/genre/crime')).text();
  const colours = new Set(
    [...html.matchAll(/--main-background-color: (#[0-9a-f]{6})/g)].map(
      (match) => match[1],
    ),
  );
  expect(colours.size).toBe(1);
});
