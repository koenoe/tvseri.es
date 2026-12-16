import { instant } from './helpers/instant';
import { expect, test } from './helpers/test';

/**
 * The support page has no data and no viewer: the whole page is the static
 * shell, and it is the App Store's Support URL. (`routes.spec.ts` checks it
 * is its own route, not the root `[id]`.)
 */

test('/support is instant on an initial page load', async ({
  baseURL,
  page,
}) => {
  await instant(
    page,
    async () => {
      await page.goto('/support');
      await expect(
        page.getByRole('heading', { level: 1, name: 'Support' }),
      ).toBeVisible();
      await expect(
        page.getByRole('link', { name: 'support@tvseri.es' }),
      ).toHaveAttribute('href', 'mailto:support@tvseri.es');
      await expect(
        page.getByRole('heading', { name: 'Report a profile' }),
      ).toBeVisible();
    },
    { baseURL },
  );
});
