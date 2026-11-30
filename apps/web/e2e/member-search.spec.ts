import { type BrowserContext, expect, type Page, test } from '@playwright/test';

import { dialog, field, open, option } from './helpers/search';
import { signInAs } from './helpers/session';
import { phoneScrollbars } from './helpers/viewport';

/**
 * Search finds a member by their exact `@handle` (signed in only; a bare
 * word never asks), and the empty circle's Find people opens search
 * with `@` typed. A member result is the recents' chip under “Members”.
 */

const members = (page: Page) =>
  dialog(page).getByRole('group', { name: 'Members' });

test('a handle typed with @ finds the member first; Enter opens their profile', async ({
  context,
  page,
}) => {
  await page.setViewportSize({ height: 900, width: 1440 });
  await signInAs(context, 'alex');
  await open(page);
  await page
    .getByRole('banner')
    .getByRole('button', { name: 'Search' })
    .click();
  await field(page).fill('@Juno');
  const juno = option(page, '@juno');
  await expect(juno).toBeVisible();
  await expect(members(page)).toBeVisible();
  await expect(juno).toHaveAttribute('aria-selected', 'true');
  await expect(juno).toHaveAttribute('href', '/u/juno');
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL('/u/juno');
});

const findPeople = async (page: Page, context: BrowserContext) => {
  await page.setViewportSize({ height: 844, width: 390 });
  await phoneScrollbars(page, 390);
  await signInAs(context, 'nina');
  await open(page, '/u/nina');
  const find = page.getByRole('button', { name: 'Find people' });
  await find.scrollIntoViewIfNeeded();
  await expect(find).toBeVisible();
  return find;
};

test('Find people on the empty circle opens search ready for a handle', async ({
  context,
  page,
}) => {
  const find = await findPeople(page, context);
  await find.click();
  await expect(field(page)).toBeFocused();
  await expect(field(page)).toHaveValue('@');
  // a lone @ asks nothing: the recents stay
  await expect(dialog(page).getByText(/^Nothing for/)).toHaveCount(0);
  await page.keyboard.type('juno');
  await expect(option(page, '@juno')).toBeVisible();
});
