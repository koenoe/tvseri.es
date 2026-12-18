import { open } from './helpers';
import { signInAs, stubFault } from './helpers/session';
import { expect, test } from './helpers/test';
import { linkedStatus } from './stub-api/fixtures/settings/connectionStatus';

/**
 * Not this show (HS States 4): a sync matched the wrong show; unmarking
 * what it wrote offers Not this show in the toast, which remembers it, and
 * Connected apps lists it on the service's page, with Forget. Stub viewer
 * `alex`: The Bear's S02E06 was written by a Netflix sync.
 */
test('unmark a synced episode, say Wrong series, then forget it in Connected apps', async ({
  context,
  page,
}) => {
  await signInAs(context, 'alex');
  // hydrated: a press on the server-drawn sheet before it does nothing
  await open(page, '/136315/the-bear?season=2&episode=6');
  await page
    .getByRole('dialog')
    .getByRole('button', { name: /Watched · tap to unmark/ })
    .click();

  const toast = page.locator('[data-sonner-toast]');
  await toast.getByRole('button', { name: 'Wrong series' }).click();
  await expect(
    toast.getByText(/^Netflix won’t match “The Bear” to The Bear/),
  ).toBeVisible();
  await expect(toast.getByRole('button', { name: 'Undo' })).toBeVisible();

  // a History tag's link: Netflix's pass, linked, opens its page on arrival
  await stubFault('alex', {
    body: linkedStatus(),
    mode: 'answer',
    path: '/me/connections/netflix',
  });
  await page.goto('/settings/connected-apps?app=netflix');
  await expect(
    page.getByRole('link', { exact: true, name: 'Netflix' }),
  ).toHaveAttribute('aria-expanded', 'true');
  const fold = page.getByRole('button', { name: /^Wrong series/ });
  await fold.click();
  await expect(page.getByText(/^“The Bear” isn’t The Bear/)).toBeVisible();
  await page.getByRole('button', { name: /^Forget / }).click();
  await expect(fold).toHaveCount(0);

  // forgotten on the server too
  await page.reload();
  await expect(
    page.getByRole('link', { exact: true, name: 'Netflix' }),
  ).toHaveAttribute('aria-expanded', 'true');
  await expect(fold).toHaveCount(0);
});
