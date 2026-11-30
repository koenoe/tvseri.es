import { instant } from '@next/playwright';
import { expect, type Page, type Route, test } from '@playwright/test';

import { open } from './helpers';
import { afterRelease } from './helpers/instantRelease';
import { coldPersonId, signInAs, slowSharedRead } from './helpers/session';

/**
 * The person page against the stub API
 * (fixtures/person.ts). `instant()` gates dynamic data: what is asserted
 * inside it is in the static shell; the viewer's watched line is the one
 * request-time hole and must not be.
 */

const CRANSTON = '/person/17419/bryan-cranston';

const name = (page: Page, text: string) =>
  page.getByRole('heading', { level: 1, name: text });

test.describe('person (/person/{id}/{slug})', () => {
  test('is instant on an initial page load: the hero and sections are in the shell', async ({
    page,
    baseURL,
  }) => {
    await instant(
      page,
      async () => {
        await page.goto(CRANSTON);
        await expect(name(page, 'Bryan Cranston')).toBeVisible();
        await expect(page.getByText('Born Mar 7, 1956 (age 70)')).toBeVisible();
        await expect(
          page.getByRole('heading', { level: 2, name: 'Known for' }),
        ).toBeVisible();
        await expect(
          page.getByRole('heading', { level: 2, name: 'Career' }),
        ).toBeVisible();
        await expect(
          page.getByRole('heading', { level: 2, name: 'Series' }),
        ).toBeVisible();
      },
      { baseURL },
    );
  });

  test('streams the watched line for a signed-in viewer, never in the shell', async ({
    context,
    page,
    baseURL,
  }) => {
    await signInAs(context, 'alex');
    const line = page.getByLabel('Watched, signed in');
    await instant(
      page,
      async () => {
        await page.goto(CRANSTON);
        await expect(name(page, 'Bryan Cranston')).toBeVisible();
        await expect(line).toHaveCount(0);
      },
      { baseURL },
    );
    await expect(line).toContainText('Watched 74 episodes, 3 of 67 series', {
      timeout: afterRelease(),
    });
    await expect(
      page.getByRole('link', {
        name: /^Breaking Bad\s?: Walter White, 62 episodes, 2008–2013\s?, 62 of 62 watched$/,
      }),
    ).toBeVisible();
  });

  test('is instant on a client navigation from search: the route shell commits at once', async ({
    page,
  }) => {
    await page.goto('/');
    await expect(page.locator('html')).toHaveAttribute('data-search-ready', '');
    await page.keyboard.press('Control+k');
    await page
      .getByRole('combobox', { name: 'Search series and people' })
      .fill('bryan');
    const result = page
      .getByRole('dialog', { name: 'Search' })
      .getByRole('option', { name: /Bryan Cranston/ });
    await expect(result).toBeVisible();
    await instant(page, async () => {
      await result.click();
      await page.waitForURL(CRANSTON);
      await expect(page.getByLabel('Loading')).toBeVisible();
    });
    await expect(name(page, 'Bryan Cranston')).toBeVisible({
      timeout: afterRelease(),
    });
  });

  test('the Guest roles row opens Shows on Guest roles', async ({ page }) => {
    await page.goto(CRANSTON);
    await page.getByRole('button', { name: /37 guest roles/ }).click();
    await expect(
      page.getByRole('button', { name: /Guest roles/, pressed: true }),
    ).toBeVisible();
    await expect(
      page.getByRole('button', { name: 'Show fewer' }),
    ).toBeVisible();
  });

  test('leading zeros 308 to the canonical id at the edge', async ({
    request,
  }) => {
    const response = await request.get('/person/017419/bryan-cranston', {
      maxRedirects: 0,
    });
    expect(response.status()).toBe(308);
    expect(response.headers().location).toBe('/person/17419/bryan-cranston');
  });

  test('an id alone 308s to the canonical URL before the page renders', async ({
    request,
  }) => {
    const response = await request.get('/person/17419', { maxRedirects: 0 });
    expect(response.status()).toBe(308);
    expect(response.headers().location).toMatch(
      /^(?:https?:\/\/[^/]+)?\/person\/17419\/bryan-cranston$/,
    );
  });

  // Production: opened by its id alone, a person whose Wikidata answer was
  // slow redirected in the stream, and Awards stayed a skeleton for good
  test('a person opened by id alone while Wikidata is slow ends on their awards, never an endless skeleton', async ({
    page,
  }) => {
    const id = coldPersonId();
    // Wikidata's 8 s wait in the API, answered just inside it
    await slowSharedRead(`/person/${id}/family-and-awards`, 8000);
    await page.goto(`/person/${id}`);
    await expect(page).toHaveURL(`/person/${id}/cold-person-${id}`);
    // The awards, or (on a machine slow enough to pass the web's 10 s) the
    // section's "didn't load" card: either way the section settles
    const settled = page
      .locator('[data-slot="person-awards"]:visible')
      .filter({ hasText: 'Emmy' })
      .or(page.getByText('Awards didn’t load.'));
    await expect(settled).toBeVisible({ timeout: 15_000 });
  });

  test('a stale slug ends on the canonical URL', async ({ page }) => {
    await page.goto('/person/17419/old-name');
    await expect(page).toHaveURL(CRANSTON);
    await expect(name(page, 'Bryan Cranston')).toBeVisible();
  });
});

// a failed list once replaced the loaded Awards card with the section's error
test('a list that fails to load says so inside the awards sheet and leaves the Awards card alone', async ({
  page,
}) => {
  await page.setViewportSize({ height: 900, width: 1440 });
  await open(page, CRANSTON);
  const awardsHead = page.getByRole('heading', {
    exact: true,
    level: 2,
    name: 'Awards',
  });
  await expect(awardsHead).toBeVisible();
  // the list's own read fails: offline, an outage
  const failing = (route: Route) => route.abort();
  await page.route('**/api/person/*/awards', failing);
  await page.getByRole('button', { name: /^All \d+ nominations$/ }).click();
  const awards = page.getByRole('dialog');
  await expect(awards.getByText('The awards didn’t load.')).toBeVisible();
  // the loaded card is still there, no section failure behind the sheet
  await expect(awardsHead).toBeVisible();
  await expect(
    page.getByText('Awards didn’t load.', { exact: true }),
  ).toHaveCount(0);
  await page.unroute('**/api/person/*/awards', failing);
  await awards.getByRole('button', { name: 'Try again' }).click();
  await expect(awards.getByRole('heading', { name: 'Won' })).toBeVisible();
  await expect(
    awards.getByText(/^\d+ wins?(, \d+ nominations?)?$/),
  ).toBeVisible();
});

test('the awards sheet is a side panel like the menu: Back closes it and stays on the page', async ({
  page,
}) => {
  await page.setViewportSize({ height: 900, width: 1440 });
  await page.goto('/privacy');
  await open(page, CRANSTON);
  await page.getByRole('button', { name: /^All \d+ nominations$/ }).click();
  const awards = page.getByRole('dialog');
  await expect(awards).toBeVisible();
  await page.goBack();
  await expect(awards).toBeHidden();
  await expect(page).toHaveURL(new RegExp(`${CRANSTON}$`));
  // ✕ closes it without leaving an entry behind
  await page.getByRole('button', { name: /^All \d+ nominations$/ }).click();
  await expect(awards).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(awards).toBeHidden();
  await page.goBack();
  await expect(page).toHaveURL(/\/privacy$/);
});
