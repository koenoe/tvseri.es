import { expect, type Page, test } from '@playwright/test';

import {
  dialog,
  enterAhead,
  field,
  marked,
  open,
  option,
} from './helpers/search';
import { signInAs } from './helpers/session';

/**
 * Search against the stub API (fixtures/search.ts). Playwright's Desktop
 * Chrome reports Windows, so the shortcut is Ctrl.
 */

async function openSearch(page: Page) {
  await page.keyboard.press('Control+k');
  await expect(field(page)).toBeFocused();
}

test('opens and closes from the shortcuts, the header button and the floating pill; Escape gives focus back', async ({
  page,
}) => {
  await open(page);

  await page.keyboard.press('Control+k');
  await expect(dialog(page)).toBeVisible();
  await expect(field(page)).toBeFocused();
  await page.keyboard.press('Control+k');
  await expect(dialog(page)).toBeHidden();

  await page.keyboard.press('Control+f');
  await expect(dialog(page)).toBeVisible();
  await page.keyboard.press('Control+f');
  await expect(dialog(page)).toBeHidden();

  const button = page
    .getByRole('banner')
    .getByRole('button', { name: 'Search' });
  await button.click();
  await expect(field(page)).toBeFocused();
  await field(page).fill('the bear');
  await expect(option(page, /The Bear/).first()).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(dialog(page)).toBeHidden();
  await expect(button).toBeFocused();

  // the pill: scroll down past 60 px, then up
  await page.evaluate(() => {
    const spacer = document.createElement('div');
    spacer.style.height = '4000px';
    document.body.append(spacer);
  });
  await page.mouse.move(600, 400);
  await page.mouse.wheel(0, 800);
  await page.mouse.wheel(0, -200);
  const header = page.locator('header[data-header-mode]');
  await expect(header).toHaveAttribute('data-header-mode', 'floating');
  await header.getByRole('button', { name: 'Search' }).click();
  await expect(field(page)).toBeFocused();
});

test('Enter opens the marked first result (the ranking’s best match), and Back restores the query and the results', async ({
  page,
}) => {
  await open(page);
  await openSearch(page);
  await field(page).fill('bre');

  // TMDB lists Breaking Bad fifth for “bre”; the ranking puts it first
  await expect(marked(page)).toHaveAttribute('href', '/1396/breaking-bad');
  await expect(marked(page).getByText('↵')).toBeVisible();
  await page.keyboard.press('Enter');

  await expect(page).toHaveURL('/1396/breaking-bad');
  await expect(dialog(page)).toBeHidden();

  await page.goBack();
  await expect(page).toHaveURL('/');
  await openSearch(page);

  await expect(field(page)).toHaveValue('bre');
  await expect(option(page, /La Brea/)).toBeVisible();
});

// Enter-ahead once pushed before the page was prefetched, so the URL waited
// for its whole dynamic render
test('Enter-ahead shows the page’s shell at once, without waiting for its dynamic render', async ({
  page,
}) => {
  await enterAhead(page);
});

test('people: a person as the best match comes first; the arrows move the marker, focus stays in the field, Enter opens the person page', async ({
  page,
}) => {
  await open(page);
  await openSearch(page);
  await field(page).fill('bryan');

  const groups = dialog(page).getByRole('group');
  await expect(groups.first()).toHaveAccessibleName('People');
  await expect(groups.nth(1)).toHaveAccessibleName('Series');
  await expect(marked(page)).toHaveAttribute(
    'href',
    '/person/17419/bryan-cranston',
  );
  await expect(marked(page)).toContainText('Actor');
  await expect(marked(page)).toContainText('Breaking Bad, Isle of Dogs');

  await page.keyboard.press('ArrowRight');
  await expect(marked(page)).toHaveAttribute(
    'href',
    '/person/29092/bryan-brown',
  );
  // ↓ crosses from the people row to the same column in the posters
  await page.keyboard.press('ArrowDown');
  await expect(marked(page)).toHaveAttribute('href', '/236732/bryans-all-in');
  await page.keyboard.press('ArrowUp');
  await expect(marked(page)).toHaveAttribute(
    'href',
    '/person/29092/bryan-brown',
  );

  await expect(field(page)).toBeFocused();
  const active = await field(page).getAttribute('aria-activedescendant');
  await expect(marked(page)).toHaveAttribute('id', active ?? '');
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL('/person/29092/bryan-brown');
});

test('recents: what was opened comes back as a chip, unmarked until ↓', async ({
  page,
}) => {
  await open(page);
  await openSearch(page);
  await field(page).fill('the bear');
  await option(page, /^The Bear/).click();
  await expect(page).toHaveURL('/136315/the-bear');

  await openSearch(page);
  await expect(
    dialog(page).getByRole('group', { name: 'Recent' }),
  ).toBeVisible();
  await expect(marked(page)).toHaveCount(0);
  await page.keyboard.press('Enter');
  await expect(dialog(page)).toBeVisible();

  await page.keyboard.press('ArrowDown');
  await expect(marked(page)).toHaveAttribute('href', '/136315/the-bear');
});

test('the 404 field opens search with its query', async ({ page }) => {
  await open(page, '/the-bear-is-not-here');
  const notFoundField = page
    .getByRole('search')
    .getByRole('searchbox', { name: 'Search series and people' });
  await notFoundField.fill('the bear');
  await notFoundField.press('Enter');

  await expect(field(page)).toHaveValue('the bear');
  await expect(marked(page)).toHaveAttribute('href', '/136315/the-bear');
});

// keys typed before the overlay's code loaded went to the page
test('typing at once after opening keeps every key and lands results', async ({
  context,
  page,
}) => {
  await signInAs(context, 'alex');
  // A cold open: the idle preload never runs (an idle callback that never
  // fires, so no timer can preload it on a slow machine either), and the
  // overlay's code arrives 400 ms after the click, so the keys come before
  // its field exists.
  await page.addInitScript(() => {
    window.requestIdleCallback = () => 0;
    window.cancelIdleCallback = () => undefined;
  });
  let slowChunks = false;
  await page.route('**/_next/static/chunks/**', async (route) => {
    if (slowChunks) {
      await new Promise((resolve) => setTimeout(resolve, 400));
    }
    await route.continue();
  });
  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute(
    'data-search-listening',
    '',
  );
  await expect(page.locator('html')).not.toHaveAttribute('data-search-ready');
  slowChunks = true;
  await page
    .getByRole('banner')
    .getByRole('button', { name: 'Search' })
    .click();
  await page.keyboard.type('the bear', { delay: 20 });

  await expect(field(page)).toHaveValue('the bear');
  await expect(marked(page)).toHaveAttribute('href', '/136315/the-bear');
  await page.keyboard.press('Escape');
  slowChunks = false;

  // after a client navigation, the shortcut, then straight into typing
  await page.goto('/the-bear-is-not-here');
  // no idle preload here: hovering a search trigger loads it
  await page
    .getByRole('banner')
    .getByRole('button', { name: 'Search' })
    .hover();
  await expect(page.locator('html')).toHaveAttribute('data-search-ready', '');
  await page.getByRole('link', { name: 'tvseri.es home' }).click();
  await expect(page).toHaveURL('/');
  await page.keyboard.press('Control+k');
  await page.keyboard.type('bre', { delay: 20 });

  await expect(field(page)).toHaveValue('bre');
  await expect(marked(page)).toHaveAttribute('href', '/1396/breaking-bad');
});

// Search once had no Watched label. The overlay sits beside the marking
// provider and reads the tab's store through MarkingStoreBridge, a path the
// overlay's unit test (inside the provider) never takes.
test('the Watched label: a fully watched show says so, signed in, and nothing else does', async ({
  page,
}) => {
  await signInAs(page.context(), 'alex');
  // the viewer's library arrives from the browser (the results stay the
  // same cached answer for everyone)
  await page.route('**/api/me/library-ids', (route) =>
    route.fulfill({
      json: { favorites: [], inProgress: [], watched: [1396], watchlist: [] },
    }),
  );
  await open(page);
  await openSearch(page);
  await field(page).fill('bre');
  await expect(option(page, /Breaking Bad/)).toContainText('Watched');
  await expect(option(page, /Breathe/)).not.toContainText('Watched');
});
