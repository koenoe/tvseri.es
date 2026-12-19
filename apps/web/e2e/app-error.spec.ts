import { expect, test } from './helpers/test';

/**
 * The views themselves are unit-tested (`views.test.tsx`); this is the one
 * check that the boundary catches a real render error. The stub's `crash` show
 * (`fixtures/crash.ts`) answers a body the page can't render.
 */

test.use({ viewport: { height: 900, width: 1440 } });

test('a page that throws shows the 500, then the offline page while offline', async ({
  context,
  page,
}) => {
  await page.goto('/900093/crash');
  await expect(
    page.getByRole('heading', {
      level: 1,
      name: '“Have you tried turning it off and on again?”',
    }),
  ).toBeVisible();
  await expect(page.getByRole('contentinfo')).toHaveCount(0);
  // one site header: the view draws none of its own
  await expect(page.locator('header[data-header-mode]')).toHaveCount(1);

  await context.setOffline(true);
  await expect(
    page.getByRole('heading', { level: 1, name: 'Waiting for a signal.' }),
  ).toBeVisible();
  await context.setOffline(false);
});
