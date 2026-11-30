import { instant } from '@next/playwright';
import { expect, test } from '@playwright/test';

/**
 * The privacy page has no data and no viewer: the whole page is the static
 * shell. (`routes.spec.ts` checks it is its own route, not the root `[id]`.)
 */

test('/privacy is instant on an initial page load', async ({
  baseURL,
  page,
}) => {
  await instant(
    page,
    async () => {
      await page.goto('/privacy');
      await expect(
        page.getByRole('heading', { level: 1, name: 'Privacy' }),
      ).toBeVisible();
      await expect(
        page.getByRole('heading', { name: 'What we store' }),
      ).toBeVisible();
      await expect(
        page.getByRole('heading', { name: 'Take it or delete it' }),
      ).toBeVisible();
    },
    { baseURL },
  );
});
