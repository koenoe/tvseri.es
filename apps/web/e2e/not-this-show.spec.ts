import { expect, test } from '@playwright/test';

import { open } from './helpers';
import { signInAs } from './helpers/session';

/**
 * Not this show (HS States 4): a sync matched the wrong show; unmarking
 * what it wrote offers Not this show in the toast, which remembers it, and
 * Connected apps lists it under the service, with Forget. Stub viewer
 * `alex`: The Bear's S02E06 was written by a Netflix sync.
 */
test('unmark a synced episode, say Not this show, then forget it in Connected apps', async ({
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
  await toast.getByRole('button', { name: 'Not this show' }).click();
  // the same toast, swapped in place, with Undo
  await expect(
    toast.getByText(/^Netflix won’t match “The Bear” to The Bear/),
  ).toBeVisible();
  await expect(toast.getByRole('button', { name: 'Undo' })).toBeVisible();

  // a History tag's link: Netflix's card opens on arrival
  await page.goto('/settings/connected-apps?app=netflix');
  const list = page.getByRole('region', { name: /^Not this show 1/ });
  await expect(list.getByText(/^“The Bear” isn’t The Bear/)).toBeVisible();
  await list.getByRole('button', { name: /^Forget / }).click();
  await expect(list).toBeHidden();

  // forgotten on the server too
  await page.reload();
  await expect(
    page.getByRole('region', { name: /^Not this show/ }),
  ).toHaveCount(0);
});
