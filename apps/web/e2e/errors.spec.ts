import { instant } from '@next/playwright';
import { expect, test } from '@playwright/test';

import { afterRelease } from './helpers/instantRelease';

/**
 * The static 404: its own shell, the search prefilled from the
 * URL, five trending posters (stub `/collection/trending`) and Pick one for
 * me (what Pick one does: `components/ui/error/views.test.tsx`).
 */

test.describe('404', () => {
  test('is static and draws the still, search, posters and Pick one', async ({
    page,
    baseURL,
  }) => {
    await instant(
      page,
      async () => {
        const response = await page.goto('/shows/breaking-bad');
        expect(response?.status()).toBe(404);
        await expect(page.getByText('Page not found')).toBeVisible();
        const posters = page
          .getByRole('region', { name: 'Or start something new' })
          .getByRole('link');
        await expect(posters).toHaveCount(5);
        await expect(posters.first()).toHaveAttribute(
          'href',
          '/225171/pluribus',
        );
        await expect(
          page.getByRole('button', { name: 'Pick one for me' }),
        ).toBeVisible();
      },
      { baseURL },
    );
    // the prefill is read from the URL after hydration
    await expect(page.getByRole('searchbox')).toHaveValue('breaking bad', {
      timeout: afterRelease(),
    });
  });
});
