import { instant } from '@next/playwright';
import { afterRelease } from './helpers/instantRelease';
import { signInAs } from './helpers/session';
import { answerTmdbImages, expect, type Page, test } from './helpers/test';
import { fontsSettled } from './helpers/viewport';

/**
 * History, the diary on a
 * production build with the stub's heavy profile: 6,000 dated episodes,
 * January 2024 to August 2026, 300 in March 2024, a 36-episode bulk day on
 * 14 Jun 2025, 600 undated.
 */

const HEAVY = 'marathonwatcher-2026';
const PATH = `/u/${HEAVY}/history`;

const diary = (page: Page) => page.locator('[data-diary]');
const month = (page: Page, name: string) =>
  page.getByRole('region', { exact: true, name });
const firstMonth = (page: Page) =>
  diary(page).locator('section[data-month]').first();
const jumpTo = (page: Page) => page.getByRole('complementary');
const clientWatchedReads = (page: Page) => {
  const reads: string[] = [];
  page.on('request', (request) => {
    if (request.url().includes('/watched')) {
      reads.push(request.url());
    }
  });
  return reads;
};

test.describe('History on a desktop', () => {
  test.use({ viewport: { height: 900, width: 1440 } });

  test('is instant on a hard load: the frame, header and placeholders are the shell', async ({
    baseURL,
    context,
    page,
  }) => {
    await signInAs(context, HEAVY);
    await instant(
      page,
      async () => {
        await page.goto(PATH);
        await expect(
          page.getByRole('heading', { level: 2, name: 'History' }),
        ).toBeVisible();
        await expect(
          page.getByText('Everything you watched, by day, newest first.', {
            exact: false,
          }),
        ).toBeVisible();
        await expect(
          page.locator('[data-placeholder="history-diary"]'),
        ).toBeVisible();
        await expect(
          page.getByRole('heading', { name: 'Jump to' }),
        ).toBeVisible();
      },
      { baseURL },
    );
    await expect(firstMonth(page)).toBeVisible({ timeout: afterRelease() });
  });

  // The first paint is the server's HTML: read with JavaScript off, the
  // month the diary opens at is already white in Jump to (and its year
  // open). It once lit nothing until hydration, and on a ?month= load the
  // newest year first
  test('Jump to has the diary’s first month white from the first paint', async ({
    browser,
  }) => {
    for (const path of [PATH, `${PATH}?month=2024-03`]) {
      const context = await browser.newContext({
        javaScriptEnabled: false,
        viewport: { height: 900, width: 1440 },
      });
      await answerTmdbImages(context);
      await signInAs(context, HEAVY);
      const page = await context.newPage();
      await page.goto(path);
      const opening = await page
        .locator('[data-slot="history-diary"] section[data-month]')
        .first()
        .getAttribute('data-month');
      expect(opening, path).toMatch(/^\d{4}-\d{2}$/);
      await expect(
        page.locator('[data-slot="history-jump"] a[aria-current="true"]'),
        path,
      ).toHaveAttribute('href', `${PATH}?month=${opening}`);
      await context.close();
    }
  });

  test('Jump to March 2024 opens the list there, Newer prepends April, This week returns', async ({
    context,
    page,
  }) => {
    await signInAs(context, HEAVY);
    await page.goto(PATH);
    await expect(firstMonth(page)).toBeVisible();
    const newest = await firstMonth(page).getAttribute('data-month');
    const reads = clientWatchedReads(page);

    await jumpTo(page)
      .getByRole('button', { name: /^2024,/ })
      .click();
    // Opened at the box's foot, the year's months fold into the box's view
    // (the box alone). They once folded out of sight, by a different
    // amount each load: the click then scrolled the page, the white month
    // moved and the year shut under the pointer.
    const march = jumpTo(page).getByRole('link', { name: /^March 2024, / });
    await expect(march).toBeInViewport({ ratio: 1 });
    await march.click();
    await page.waitForURL(`**${PATH}?month=2024-03`);
    await expect(firstMonth(page)).toHaveAttribute('data-month', '2024-03');
    // the jump is the page's own read, not a client page read
    expect(reads).toEqual([]);
    await expect(
      jumpTo(page).getByRole('link', { name: /^March 2024, / }),
    ).toHaveAttribute('aria-current', 'true');
    // the header line counts the whole month, though only 100 are loaded
    await expect(month(page, 'March 2024')).toContainText(
      /^March 2024(29\d|300) episodes · \d+h/,
    );

    const newer = page.getByRole('button', { name: 'Newer: April 2024' });
    await expect(newer).toBeVisible();
    await newer.click();
    await page.waitForURL(`**${PATH}?month=2024-04`);
    await expect(month(page, 'April 2024')).toBeAttached();
    await expect(
      page.getByRole('button', { name: 'Newer: May 2024' }),
    ).toBeVisible();

    await jumpTo(page)
      .getByRole('link', { name: /This week/ })
      .click();
    await page.waitForURL(
      (url) => url.pathname === PATH && !url.searchParams.has('month'),
    );
    await expect(firstMonth(page)).toHaveAttribute('data-month', newest ?? '');
    // white in its open year again, not under the 2024 opened from here
    await expect(
      jumpTo(page).locator(`a[href="${PATH}?month=${newest}"]`),
    ).toHaveAttribute('aria-current', 'true');
    expect(await page.evaluate(() => window.scrollY)).toBeLessThan(400);
  });

  test('Back restores the months loaded above and below', async ({
    context,
    page,
  }) => {
    await signInAs(context, HEAVY);
    await page.goto(`${PATH}?month=2024-03`);
    await page.getByRole('button', { name: 'Newer: April 2024' }).click();
    await page.waitForURL(`**${PATH}?month=2024-04`);
    const row = month(page, 'April 2024').getByRole('link').first();
    await row.click();
    await page.waitForURL((url) => !url.pathname.startsWith('/u/'));
    await page.goBack();
    await page.waitForURL(`**${PATH}?month=2024-04`);
    await expect(month(page, 'April 2024')).toBeAttached();
    await expect(month(page, 'March 2024')).toBeAttached();
    await expect(
      page.getByRole('button', { name: 'Newer: May 2024' }),
    ).toBeVisible();
  });

  // A Motion element without its renderer draws its `initial`: the opened
  // episodes stayed invisible while the chunk failed
  test('with Motion’s layout chunk blocked, a run’s opened episodes are visible', async ({
    context,
    page,
  }) => {
    // the domMax chunk (drag and layout): the only one with `snapToCursor`
    let blocked = 0;
    await page.route('**/_next/static/chunks/*.js', async (route) => {
      const response = await route.fetch();
      const body = await response.text();
      if (body.includes('snapToCursor')) {
        blocked += 1;
        await route.abort();
        return;
      }
      await route.fulfill({ body, response });
    });
    await signInAs(context, HEAVY);
    await page.goto(`${PATH}?month=2025-06`);
    const bulk = month(page, 'June 2025')
      .locator('[data-diary-day]')
      .filter({ hasText: 'Marked in one go' })
      .first();
    await bulk.scrollIntoViewIfNeeded();
    const toggle = bulk.locator('button[aria-controls]');
    await toggle.click();
    await expect(toggle).toHaveAttribute('aria-expanded', 'true');
    const list = page.locator(`#${await toggle.getAttribute('aria-controls')}`);
    await expect(list.getByRole('link')).toHaveCount(36);
    expect(blocked).toBeGreaterThan(0);
    // toBeVisible counts opacity 0 as visible: read what is drawn
    const opened = list.locator('li').last();
    await expect
      .poll(() => opened.evaluate((node) => getComputedStyle(node).opacity))
      .toBe('1');
    // The page keeps asking for chunks (prefetches) after the assertions:
    // let the handler finish the ones it is reading before the test closes
    // the page under it ("Response has been disposed")
    await page.unrouteAll({ behavior: 'wait' });
  });

  test('a visitor gets no ⋯ and no This week; New to you with + once per show', async ({
    context,
    page,
  }) => {
    await signInAs(context, 'alex');
    await page.goto(PATH);
    await expect(firstMonth(page)).toBeVisible();
    await expect(
      page.getByText(`What ${HEAVY} watched, by day`, { exact: false }),
    ).toBeVisible();
    await expect(
      page.getByRole('button', { name: /^More actions for / }),
    ).toHaveCount(0);
    await expect(
      jumpTo(page).getByRole('link', { name: /This week/ }),
    ).toHaveCount(0);
    const add = page
      .getByRole('button', { name: /^Add .+ to my watchlist$/ })
      .first();
    await expect(add).toBeVisible();
    const label = (await add.getAttribute('aria-label')) ?? '';
    const show = label.replace(/^Add /, '').replace(/ to my watchlist$/, '');
    // once per show, however many rows it has
    await expect(
      page.getByRole('button', { exact: true, name: label }),
    ).toHaveCount(1);
    await add.click();
    await expect(
      page.getByRole('button', { name: `${show} is on my watchlist` }),
    ).toHaveAttribute('aria-pressed', 'true');
  });

  test('the undated note only at the true end', async ({ context, page }) => {
    await signInAs(context, 'alex');
    await page.goto('/u/alex/history');
    await expect(
      page.getByText('Older months load as you scroll.'),
    ).toBeVisible();
    await expect(
      page.getByText('I don’t remember', { exact: false }),
    ).toHaveCount(0);
    await page.keyboard.press('End');
    await expect(
      page.getByText(
        /^\d+ episodes marked “I don’t remember” have no date: they count in your totals/,
      ),
    ).toBeVisible({ timeout: 15_000 });
    await expect(
      page.getByText('Older months load as you scroll.'),
    ).toHaveCount(0);
  });

  test('day 0 brings a history in', async ({ context, page }) => {
    await signInAs(context, 'nina');
    await page.goto('/u/nina/history');
    await expect(page.getByText('Nothing watched yet')).toBeVisible();
    await expect(
      page.getByRole('link', { name: 'Import a file' }),
    ).toHaveAttribute('href', '/settings/import');
    await expect(
      page.getByRole('link', { name: 'Connect an app' }),
    ).toHaveAttribute('href', '/settings/connected-apps');
  });
});

test.describe('History on a phone', () => {
  test.use({ viewport: { height: 844, width: 390 } });

  test('no header; Jump in the month header opens the sheet, a pick jumps and closes it', async ({
    context,
    page,
  }) => {
    await signInAs(context, HEAVY);
    await page.goto(PATH);
    await expect(firstMonth(page)).toBeVisible();
    await expect(
      page.getByRole('heading', { level: 2, name: 'History' }),
    ).toBeHidden();
    await expect(page.getByRole('heading', { name: 'Jump to' })).toBeHidden();
    await firstMonth(page).getByRole('button', { name: 'Jump' }).click();
    const sheet = page.getByRole('dialog', { name: 'Jump to' });
    await expect(sheet).toBeVisible();
    await sheet.getByRole('button', { name: /^2025,/ }).click();
    await sheet.getByRole('link', { name: /^June 2025,/ }).click();
    await page.waitForURL(`**${PATH}?month=2025-06`);
    await expect(sheet).toBeHidden();
    await expect(firstMonth(page)).toHaveAttribute('data-month', '2025-06');
  });
});

// A day off screen is skipped (`content-visibility`) at an estimated height
// (`daySize`). The estimate once counted the day's rule and padding too:
// every skipped day was 29px too tall (25px on a phone, whose runs were 4px
// short), so the month below moved up as the days at the screen's foot
// rendered (CLS). Each skipped day is measured, then rendered in place: the
// two heights match.
for (const viewport of [
  { height: 900, width: 1440 },
  { height: 844, width: 390 },
] as const) {
  test(`a skipped day is the height it renders at, at ${viewport.width}px`, async ({
    context,
    page,
  }) => {
    await page.setViewportSize(viewport);
    await signInAs(context, 'alex');
    await page.goto('/u/alex/history');
    await expect(firstMonth(page)).toBeVisible();
    await fontsSettled(page);
    // in one pass in the page: the list may add days below at any moment
    const days = await page
      .locator('[data-diary-day]')
      .evaluateAll((elements) => {
        const skipped = elements.filter(
          (day) =>
            day.firstElementChild?.checkVisibility({
              contentVisibilityAuto: true,
            }) === false,
        );
        const estimated = skipped.map(
          (day) => day.getBoundingClientRect().height,
        );
        for (const day of skipped) {
          (day as HTMLElement).style.contentVisibility = 'visible';
        }
        return skipped.map((day, index) => ({
          day: day.querySelector('time')?.getAttribute('datetime'),
          estimated: Math.round(estimated[index] ?? 0),
          rendered: Math.round(day.getBoundingClientRect().height),
        }));
      });
    expect(days.length).toBeGreaterThan(0);
    expect(
      days.filter(
        ({ estimated, rendered }) => Math.abs(estimated - rendered) > 1,
      ),
    ).toEqual([]);
  });
}
