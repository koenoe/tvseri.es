import { instant } from '@next/playwright';
import { expect, type Page, test } from '@playwright/test';

import { afterRelease } from './helpers/instantRelease';
import { signInAs } from './helpers/session';

/**
 * Circle (`/u/{username}/circle`): your
 * follows ranked by taste match and who to follow back; on someone else's
 * profile, who they follow and who follows them. Taste match and discovery,
 * never a race: no rank numbers, no leaderboard.
 */

const rowNames = (page: Page, section: string) =>
  page
    .getByRole('region', { name: section })
    .getByRole('listitem')
    .getByRole('link');

/** A person's row: the list item holding the link named with their username */
const person = (page: Page, username: string, section?: string) =>
  (section ? page.getByRole('region', { name: section }) : page)
    .getByRole('listitem')
    .filter({ has: page.getByRole('link', { exact: true, name: username }) });

test.describe('your own Circle', () => {
  test.beforeEach(async ({ page }) => {
    await signInAs(page.context(), 'alex');
  });

  test('is instant on an initial load, and from the tab', async ({
    page,
    baseURL,
  }) => {
    await instant(
      page,
      async () => {
        await page.goto('/u/alex/circle');
        await expect(
          page.getByRole('navigation', { name: 'Profile' }),
        ).toBeVisible();
        // the match key and the rows' placeholder are in the shell
        await expect(
          page.getByRole('heading', { name: 'How a match is made' }),
        ).toBeVisible();
        await expect(page.locator('[data-placeholder="circle"]')).toBeVisible();
      },
      { baseURL },
    );
    await expect(rowNames(page, 'You follow').first()).toBeVisible({
      timeout: afterRelease(),
    });

    await page.goto('/u/alex');
    await expect(page.getByRole('heading', { name: 'Up next' })).toBeVisible();
    await instant(page, async () => {
      await page
        .getByRole('navigation', { name: 'Profile' })
        .getByRole('link', { name: 'Circle' })
        .click();
      await page.waitForURL('**/u/alex/circle');
      await expect(
        page.getByRole('heading', { name: 'How a match is made' }),
      ).toBeVisible();
    });
    await expect(page.getByRole('heading', { name: 'Circle' })).toBeVisible({
      timeout: afterRelease(),
    });
  });

  test('Follow back is instant and the count follows; a row opens their profile', async ({
    page,
  }) => {
    await page.goto('/u/alex/circle');
    const sam = person(page, 'sam', 'Follows you');
    await sam.getByRole('button', { name: 'Follow back' }).click();
    await expect(sam.getByRole('button', { name: 'Following' })).toBeVisible();
    await expect(page.getByText('9 following · 6 followers')).toBeVisible();
    // the page's refresh moves sam among the people you follow
    await expect(rowNames(page, 'You follow')).toContainText(['sam']);
    await expect(rowNames(page, 'Follows you')).toHaveText(['noor']);
    await expect(page.getByText('9 following · 6 followers')).toBeVisible();
    await person(page, 'tamsin').getByRole('link').click();
    await page.waitForURL('**/u/tamsin');
  });
});
