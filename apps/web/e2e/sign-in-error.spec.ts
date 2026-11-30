import { instant } from '@next/playwright';
import { expect, test } from '@playwright/test';

import { afterRelease } from './helpers/instantRelease';

/**
 * A sign-in that fails on our side lands on the static “Sign-in broke” page,
 * with Try again back to where the login was going. Where the callback
 * sends each failure: `api/auth/callback/route.test.ts`.
 */

test.describe('sign-in errors', () => {
  test('the “Sign-in broke” page is static, and Try again keeps the return path', async ({
    baseURL,
    page,
  }) => {
    await instant(
      page,
      async () => {
        await page.goto('/sign-in/error?returnTo=%2Fu%2Fmargaux');
        await expect(
          page.getByRole('heading', { name: 'Sign-in broke on our side.' }),
        ).toBeVisible();
        await expect(page.getByText('Something broke')).toBeVisible();
        await expect(
          page.getByRole('link', { exact: true, name: 'Home' }),
        ).toBeVisible();
      },
      { baseURL },
    );
    await expect(page.getByRole('link', { name: 'Try again' })).toHaveAttribute(
      'href',
      '/api/auth/login?returnTo=%2Fu%2Fmargaux',
      { timeout: afterRelease() },
    );
  });
});
