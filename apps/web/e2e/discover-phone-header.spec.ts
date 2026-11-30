import { expect, type Page, test } from '@playwright/test';

import { open } from './helpers';

/**
 * On a phone landing the header shrinks to the page's
 * name (with search and menu, on the page ground) once the title scrolls
 * away, scrolling either way. It is the site's own header, not a second bar.
 */
test.use({ viewport: { height: 844, width: 390 } });

// One landing stands for all six: they share the header's name bar.
const path = '/genre/crime';
const name = 'Crime';

const header = (page: Page) => page.locator('header');

const scrollTo = (page: Page, y: number) =>
  page.evaluate((top) => window.scrollTo(0, top), y);

test(`${path} shows its name in the header once the title scrolls away`, async ({
  page,
}) => {
  await open(page, path);
  await expect(header(page)).toHaveAttribute('data-header-named', 'false');
  await expect(header(page)).not.toContainText(name);

  await scrollTo(page, 700);
  await expect(header(page)).toHaveAttribute('data-header-named', 'true');
  await expect(header(page)).toContainText(name);
  await expect(
    header(page).getByRole('button', { name: 'Search' }),
  ).toBeVisible();
  await expect(
    header(page).getByRole('button', { name: 'Menu' }),
  ).toBeVisible();
  await expect(header(page).getByText('Sign in')).toBeHidden();

  // scrolling up keeps the name bar instead of the pill
  await scrollTo(page, 500);
  await expect(header(page)).toHaveAttribute('data-header-named', 'true');
  await expect(header(page)).toContainText(name);

  await scrollTo(page, 0);
  await expect(header(page)).toHaveAttribute('data-header-named', 'false');
  await expect(header(page)).not.toContainText(name);
});
