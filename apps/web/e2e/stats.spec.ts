import { hasShareCard } from '../src/lib/stats/statsYear';
import { expectHydrated } from './helpers';
import { instant } from './helpers/instant';
import { afterRelease } from './helpers/instantRelease';
import { prefetched } from './helpers/prefetched';
import { signInAs } from './helpers/session';
import { expect, type Page, test } from './helpers/test';
import { fontsSettled, phoneScrollbars } from './helpers/viewport';

/** `/u/{username}/stats/{year}`: public, rendered per request from cached reads. */
// Years relative to today, so nothing turns red on 1 January. The stub has
// data for 2024 to 2026 (fixtures/stats); a later year reads as 2026's.
const THIS_YEAR = new Date().getUTCFullYear();
const LAST_YEAR = THIS_YEAR - 1;
const YEAR_BEFORE = THIS_YEAR - 2;
const PAGE = `/u/lena/stats/${LAST_YEAR}`;

/** The page has hydrated: its controls take input */
const hydrated = (page: Page) =>
  expect(page.locator('html')).toHaveAttribute('data-search-ready', '');

test.describe('stats', () => {
  // No URL prerenders (page.tsx: no seed): a page load paints the route's
  // shell, the year's skeleton, and the year streams in
  test('is instant on a page load, signed out', async ({ page, baseURL }) => {
    await instant(
      page,
      async () => {
        await page.goto(PAGE);
        await expect(page.getByTestId('route-stats')).toBeAttached();
        await expect(
          page.locator('[data-placeholder="stats-header"]'),
        ).toBeVisible();
      },
      { baseURL },
    );
    await expect(
      page.getByRole('heading', { level: 1, name: String(LAST_YEAR) }),
    ).toBeVisible({ timeout: afterRelease() });
    await expect(
      page.getByRole('heading', { name: 'The year in series' }),
    ).toBeVisible();
  });

  // The profile's "{year} so far" Stats link fetches its year on intent (a
  // per-link prefetch: a mouse resting on it, or keyboard focus), so the
  // click commits the year's header at once, the week chart its strip
  // grows into (`yearWeeks.ts`). A click alone is no intent: it gets the
  // route's App Shell, the year's skeleton.
  test('the profile’s year so far opens its Stats year instantly after intent', async ({
    baseURL,
    page,
  }) => {
    await signInAs(page.context(), 'alex');
    await page.setViewportSize({ height: 900, width: 1440 });
    const path = `/u/alex/stats/${THIS_YEAR}`;
    // The link's own prefetch in view (the route's App Shell), not the
    // whole page's: the profile prefetches about 40 segments four at a
    // time, plus the year's ISR-fallback retries 2s apart, and on a loaded
    // machine they outlasted the 10s wait for all of them
    const statsShell = prefetched(page, (pathname) => pathname === path);
    await page.goto('/u/alex');
    await hydrated(page);
    const block = page.locator('section[aria-labelledby="i-yr"]');
    const stats = block.getByRole('link', { name: 'Stats' });
    await stats.scrollIntoViewIfNeeded();
    await expect(stats).toBeVisible();
    await statsShell;
    await instant(
      page,
      async () => {
        // the per-link prefetch (`2`): shell prefetches (`1`) for the same
        // URL land inside the lock too (see instant.spec.ts)
        const prefetched = page.waitForResponse(
          (response) =>
            new URL(response.url()).pathname === path &&
            response.request().headers()['next-router-prefetch'] === '2',
        );
        await stats.hover();
        await (await prefetched).finished();
        await stats.click();
        await page.waitForURL((url) => url.pathname === path);
        await expect(
          page.getByRole('heading', { level: 1, name: String(THIS_YEAR) }),
        ).toBeVisible();
        // the week chart the strip grows into is in the same commit, and
        // the year's skeleton (what a click without intent commits) is not
        await expect(page.locator('[data-slot="stats-header"]')).toBeVisible();
        await expect(
          page.locator('[data-placeholder="stats-header"]'),
        ).toHaveCount(0);
      },
      baseURL ? { baseURL } : undefined,
    );
    await expect(page.getByTestId('route-stats')).toBeVisible({
      timeout: afterRelease(),
    });
  });

  // The sidebar and the phone head are the Stats layout's (above `[year]`):
  // a year switch keeps them mounted (no skeleton, the same nodes), the
  // clicked year is the selected one while the new year is still its
  // static shell, and the new year opens at the top of the page.
  for (const width of [1440]) {
    test(`a year switch keeps the sidebar and selects the year at once at ${width}px`, async ({
      baseURL,
      page,
    }) => {
      await page.setViewportSize({ height: 900, width });
      await phoneScrollbars(page, width);
      await page.goto(PAGE);
      await hydrated(page);
      const name = width >= 1024 ? 'stats-aside' : 'stats-phone-head';
      const head = page.locator(`[data-slot="${name}"]`);
      const target = head.getByRole('link', {
        name: new RegExp(`^${YEAR_BEFORE}`),
      });
      const current = head.getByRole('link', {
        name: new RegExp(`^${LAST_YEAR}`),
      });
      await expect(current).toHaveAttribute('aria-current', 'page');
      await expect(target).toBeVisible();
      if (width >= 1024) {
        // the sticky sidebar, with the page scrolled
        await page.mouse.wheel(0, 800);
        await expect
          .poll(() => page.evaluate(() => window.scrollY))
          .toBeGreaterThan(0);
      }
      // The nodes before the switch, and any sidebar skeleton that appears
      await page.evaluate((slot) => {
        const state = window as unknown as {
          kept: Element[];
          ghosts: string[];
        };
        const root = document.querySelector(`[data-slot="${slot}"]`);
        const link = root?.querySelector('a[aria-current="page"]');
        state.kept = [root, link].filter((node): node is Element => !!node);
        state.ghosts = [];
        const ghost =
          '[data-placeholder="stats-aside"], [data-placeholder="stats-phone-head"]';
        new MutationObserver((records) => {
          for (const record of records) {
            for (const node of record.addedNodes) {
              if (
                node instanceof Element &&
                (node.matches(ghost) || node.querySelector(ghost))
              ) {
                state.ghosts.push(node.outerHTML.slice(0, 80));
              }
            }
          }
        }).observe(document.body, { childList: true, subtree: true });
      }, name);
      const keptNodes = () =>
        page.evaluate((slot) => {
          const { kept } = window as unknown as { kept: Element[] };
          return (
            kept.length === 2 &&
            kept.every((node) => node.isConnected) &&
            document.querySelector(`[data-slot="${slot}"]`) === kept[0]
          );
        }, name);
      await instant(
        page,
        async () => {
          await target.click();
          await page.waitForURL(
            (url) => url.pathname === `/u/lena/stats/${YEAR_BEFORE}`,
          );
          // selected from the static shell: no server render needed
          await expect(target).toHaveAttribute('aria-current', 'page');
          await expect(current).not.toHaveAttribute('aria-current');
          expect(await keptNodes()).toBe(true);
        },
        baseURL ? { baseURL } : undefined,
      );
      await expect(
        page.getByRole('heading', { level: 1, name: String(YEAR_BEFORE) }),
      ).toBeVisible({ timeout: afterRelease() });
      await expect(target).toHaveAttribute('aria-current', 'page');
      expect(await keptNodes()).toBe(true);
      expect(
        await page.evaluate(
          () => (window as unknown as { ghosts: string[] }).ghosts,
        ),
      ).toEqual([]);
      expect(await page.evaluate(() => window.scrollY)).toBe(0);
    });
  }

  // Share is only shown and served for your own profile: signed out or
  // visiting another member hides the Share button and blocks /card (401/403).
  // Signed in as the owner opens the card sheet and serves the JPEG.
  test('Share opens the year’s card for the owner only; blocked for visitors', async ({
    context,
    page,
    request,
  }) => {
    await page.setViewportSize({ height: 900, width: 390 });
    await phoneScrollbars(page, 390);

    // Signed out: no Share button and /card returns 401
    await page.goto(PAGE);
    await hydrated(page);
    await expect(page.getByRole('button', { name: /^Share / })).toHaveCount(0);
    const anonCard = await request.get(
      `${PAGE}/card?format=story&theme=colour`,
    );
    expect(anonCard.status()).toBe(401);

    // Signed in as another user: no Share button and /card returns 403
    await signInAs(context, 'alex');
    await page.goto(PAGE);
    await hydrated(page);
    await expect(page.getByRole('button', { name: /^Share / })).toHaveCount(0);
    const otherCard = await context.request.get(
      `${PAGE}/card?format=story&theme=colour`,
    );
    expect(otherCard.status()).toBe(403);

    // Signed in as owner (lena): Share opens the card and /card serves JPEG
    await signInAs(context, 'lena');
    await page.goto(PAGE);
    await hydrated(page);
    const share = page.getByRole('button', { name: `Share ${LAST_YEAR}` });
    await expect(share).toHaveCount(1);
    await share.click();
    const panel = page.getByRole('dialog', {
      name: `lena’s ${LAST_YEAR}, as a card`,
    });
    await expect(panel).toBeVisible();
    await expect(panel.getByText('Share', { exact: true })).toHaveCount(0);
    const card = await context.request.get(
      `${PAGE}/card?format=story&theme=colour`,
    );
    expect(card.status()).toBe(200);
    expect(card.headers()['content-type']).toBe('image/jpeg');

    await page.goto(`/u/lena/stats/${THIS_YEAR}`);
    await expect(
      page.getByRole('heading', { level: 1, name: String(THIS_YEAR) }),
    ).toBeVisible();
    const sharesNow = hasShareCard(THIS_YEAR, new Date());
    await expect(page.getByRole('button', { name: /^Share / })).toHaveCount(
      sharesNow ? 1 : 0,
    );
    const current = await context.request.get(
      `/u/lena/stats/${THIS_YEAR}/card?format=square&theme=dark`,
    );
    expect(current.status()).toBe(sharesNow ? 200 : 404);
  });

  // The user lookup unavailable once left a row failure ("The rest of the
  // page is fine.") over an empty page: it is the data-down page, with no
  // sidebar or phone head beside it
  test('a failed user lookup is the whole data-down page at 390px', async ({
    page,
  }) => {
    test.setTimeout(60_000);
    await page.setViewportSize({ height: 900, width: 390 });
    await page.goto(`/u/out-500-user/stats/${LAST_YEAR}`);
    await expect(page.getByText('Our series data is on a break.')).toBeVisible({
      timeout: 30_000,
    });
    await expect(page.getByText('The rest of the page is fine.')).toHaveCount(
      0,
    );
    await expect(page.getByRole('complementary')).toBeHidden();
    await expect(
      page.locator(
        '[data-slot="stats-aside"], [data-slot="stats-phone-head"], [data-placeholder="stats-aside"], [data-placeholder="stats-phone-head"]',
      ),
    ).toHaveCount(0);
  });

  // An unknown user's Stats page is the 404 from its metadata on.
  // The year renders in the page's Suspense child (a cached shell per URL),
  // so the not-found UI streams in after the shell; Next marks it noindex.
  test('shows the noindex 404 for a well-formed unknown user or year', async ({
    page,
  }) => {
    for (const url of [
      `/u/nobody-here/stats/${LAST_YEAR}`,
      `/u/lena/stats/${THIS_YEAR + 5}`,
    ]) {
      await page.goto(url);
      await expect(
        page.locator('meta[name="robots"][content="noindex"]').first(),
      ).toBeAttached();
      await expect(
        page.getByRole('heading', { level: 1, name: /^\d{4}$/ }),
      ).toHaveCount(0);
    }
  });

  // A phone shows the year in series a quarter at a time: a quarter's
  // button jumps there from the keyboard (no dragging), a line out of view
  // says where it is, and the overview's slider moves a week, or to the ends
  test('a phone browses the year in series by quarter and by its overview', async ({
    page,
  }) => {
    await page.setViewportSize({ height: 900, width: 390 });
    await phoneScrollbars(page, 390);
    await page.goto(PAGE);
    const section = page.locator(
      'section[aria-labelledby="year-in-shows-title"]',
    );
    await section.scrollIntoViewIfNeeded();
    await hydrated(page);
    const quarters = section.getByRole('group', { name: 'Quarter' });
    const first = quarters.getByRole('button', { name: 'Jan–Mar' });
    const last = quarters.getByRole('button', { name: 'Oct–Dec' });
    const lit = quarters.locator('[aria-pressed="true"]');
    // a finished year opens on its first quarter
    await expect(first).toHaveAttribute('aria-pressed', 'true');
    const scroller = section.getByRole('region', { name: /week by week$/ });
    const scrollLeft = () => scroller.evaluate((el) => el.scrollLeft);
    await expect.poll(scrollLeft).toBe(0);
    const row = section.locator('#year-in-shows-rows [role="img"]').first();
    // every row keeps its full label, wherever the window is
    await expect(row).toHaveAttribute(
      'aria-label',
      /^.+: \d+ episodes?, .+ to .+, .+, (finished|still watching|caught up)$/,
    );

    await last.focus();
    await page.keyboard.press('Enter');
    await expect(last).toHaveAttribute('aria-pressed', 'true');
    await expect(first).toHaveAttribute('aria-pressed', 'false');
    await expect.poll(scrollLeft).toBeGreaterThan(0);
    // the first series, watched early in the year, points back to it
    const pointer = row.getByText(/^(Jan|Feb|Mar)/).first();
    await expect(pointer).toHaveCSS('opacity', '1');

    await scroller.focus();
    const before = await scrollLeft();
    await page.keyboard.press('ArrowLeft');
    await expect.poll(scrollLeft).toBeLessThan(before);

    const slider = section.getByRole('slider', { name: 'Weeks in view' });
    await slider.focus();
    await page.keyboard.press('Home');
    await expect.poll(scrollLeft).toBe(0);
    await expect(lit).toHaveText('Jan–Mar');
    await expect(slider).toHaveAttribute('aria-valuenow', '0');
    await expect(slider).toHaveAttribute(
      'aria-valuetext',
      /^January to (March|April)$/,
    );
    await page.keyboard.press('ArrowRight');
    await expect(slider).toHaveAttribute('aria-valuenow', '1');
    await page.keyboard.press('End');
    await expect(lit).toHaveText('Oct–Dec');
    const max = await scroller.evaluate(
      (el) => el.scrollWidth - el.clientWidth,
    );
    // Read after the next frame, which is when Chromium lands what was left
    // of a running scroll animation on top of an instant scroll
    const settledLeft = () =>
      scroller.evaluate(
        (el) =>
          new Promise<number>((resolve) =>
            requestAnimationFrame(() =>
              requestAnimationFrame(() => resolve(el.scrollLeft)),
            ),
          ),
      );
    await expect.poll(settledLeft).toBe(max);

    // the slider moved while a tapped quarter still scrolls there: the
    // slider's spot holds (it ended up to 4 weeks off)
    await first.focus();
    await page.keyboard.press('Enter');
    await slider.focus();
    await page.keyboard.press('End');
    await expect.poll(settledLeft).toBe(max);
  });

  test('sends another spelling of the username to the canonical URL', async ({
    page,
  }) => {
    // The redirect happens in the stream (a client-side replace). A string
    // (against baseURL) is compared with the address as it changes; a
    // predicate also waits for the canonical page's `load` event, which a
    // slow chunk can hold.
    await page.goto(`/u/LENA/stats/${LAST_YEAR}`, { waitUntil: 'commit' });
    await expect(page).toHaveURL(PAGE);
  });

  // The page is public and cached: the + and the ⋯ are the signed-in
  // viewer's own, streamed in
  test('signed in, the + is the viewer’s watchlist toggle and the ⋯ their Remote', async ({
    context,
    page,
  }) => {
    await signInAs(context, 'alex');
    await page.goto(PAGE);
    const popular = page.locator('section', {
      has: page.getByRole('heading', { name: 'Popular unwatched' }),
    });
    await expect(
      popular.getByRole('button', { name: /to watchlist$/ }).first(),
    ).toHaveAttribute('aria-pressed', 'false');
    await page
      .getByRole('heading', { name: /^Finished in/ })
      .scrollIntoViewIfNeeded();
    const more = page
      .getByRole('button', { name: /^More actions for/ })
      .filter({ visible: true })
      .first();
    // a press before the tile hydrates is dropped (seen under full-suite load)
    await expectHydrated(more);
    await more.click();
    await expect(
      page.getByRole('menu', { name: /^Actions for/ }),
    ).toBeVisible();
  });
});

// The tiles' "vs." lines ran across the dividers on a phone and the First
// and last cards cut their episode title to two letters. A "vs." line
// drops whole where the tile can't hold it.
for (const width of [360] as const) {
  test(`tiles and First and last keep their text at ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ height: 900, width });
    await phoneScrollbars(page, width);
    await page.goto(PAGE);
    const tiles = page.locator(
      '[data-slot="stats-tiles"] [role="group"] > div',
    );
    await expect(tiles.first()).toBeVisible();
    await fontsSettled(page);
    const spills = await tiles.evaluateAll((nodes) =>
      nodes.flatMap((tile) => {
        const box = tile.getBoundingClientRect();
        return Array.from(tile.querySelectorAll('span'))
          .filter((span) => span.childElementCount === 0)
          .map((span) => span.getBoundingClientRect())
          .filter((line) => line.width > 0 && line.right > box.right + 1)
          .map((line) => `${line.right - box.right}px past its tile`);
      }),
    );
    expect(spills).toEqual([]);
    const titles = page
      .getByRole('region', { name: 'First and last' })
      .locator('article .truncate');
    const count = await titles.count();
    // whole, or cut only after a readable stretch (a long title)
    for (let index = 0; index < count; index += 1) {
      const { cut, width } = await titles.nth(index).evaluate((node) => ({
        cut: node.scrollWidth > node.clientWidth + 1,
        width: node.clientWidth,
      }));
      expect(!cut || width >= 150).toBe(true);
    }
  });
}
