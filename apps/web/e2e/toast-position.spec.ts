import { expect, test } from '@playwright/test';

import { open } from './helpers';
import { signInAs } from './helpers/session';
import { untilStable } from './helpers/viewport';

// A toast raised from the ⋯ sheet that stays open (Add to watchlist)
// was drawn over the sheet's own action tiles (f7e9abb83). It rises above
// the sheet.
test('on a phone the toast rises above the open ⋯ sheet', async ({
  context,
  page,
}) => {
  await page.setViewportSize({ height: 844, width: 390 });
  await signInAs(context, 'alex');
  await open(page, '/136315/the-bear');
  await page
    .getByRole('button', { name: 'More actions for The Bear' })
    .filter({ visible: true })
    .first()
    .click();
  // the panel: the dialog's second child (after the dim; the toast host
  // moves in after it)
  const sheet = page.locator('dialog[open] > div').nth(1);
  await page.getByRole('menuitemcheckbox', { name: /watchlist/ }).click();
  const toast = page.locator('[data-sonner-toast]').first();
  await expect(toast).toBeVisible();
  await expect(page.locator('dialog[open]')).toHaveCount(1);
  // the toast's rise and the sheet's entry are over
  await untilStable(
    () => Promise.all([toast.boundingBox(), sheet.boundingBox()]),
    { message: 'the toast and the sheet settle' },
  );
  const sheetBox = await sheet.boundingBox();
  const box = await toast.boundingBox();
  expect(sheetBox && box).toBeTruthy();
  if (sheetBox && box) {
    expect(box.y + box.height).toBeLessThanOrEqual(sheetBox.y);
  }
});
