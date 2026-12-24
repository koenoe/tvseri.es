import { instant } from './helpers/instant';
import { afterRelease } from './helpers/instantRelease';
import { expect, test } from './helpers/test';

/**
 * The static 404: five trending posters (stub `/collection/trending`) and Pick
 * one for me (what Pick one does: `components/ui/error/views.test.tsx`).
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

  // 3 Dec 2026: on Next 16.5.0 every link on the static 404 loaded a new
  // document, so the click lost the router's cache and flashed white
  test('its links open in the app, not as a new document', async ({ page }) => {
    await page.goto('/shows/breaking-bad');
    // the prefill comes with hydration: from here a click is the router's
    await expect(page.getByRole('searchbox')).toHaveValue('breaking bad');
    const documents: string[] = [];
    page.on('request', (request) => {
      if (request.isNavigationRequest()) {
        documents.push(request.url());
      }
    });
    await page
      .getByRole('region', { name: 'Or start something new' })
      .getByRole('link')
      .first()
      .click();
    await expect(page).toHaveURL('/225171/pluribus');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    expect(documents).toEqual([]);
  });
});
