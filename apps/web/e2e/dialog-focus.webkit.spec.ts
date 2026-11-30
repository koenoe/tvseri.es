import { expect, test } from '@playwright/test';

import { field, open, dialog as searchDialog } from './helpers/search';
import { signInAs } from './helpers/session';

/**
 * Safari doesn't focus a button when it is clicked, so a dialog can't learn
 * its opener from `document.activeElement`: focus has to come back to the
 * control that was clicked (shared `Dialog`).
 */
test('focus returns to the clicked trigger after a dialog closes', async ({
  context,
  page,
}) => {
  await signInAs(context, 'alex');
  await page.goto('/settings/data');
  const trigger = page.getByRole('button', { name: 'Delete account' });
  await trigger.click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();

  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(trigger).toBeFocused();

  await trigger.click();
  await expect(dialog).toBeVisible();
  await dialog.getByRole('button', { name: 'Cancel' }).click();
  await expect(dialog).toBeHidden();
  await expect(trigger).toBeFocused();
});

// Search closed its modal dialog after focusing the header's Search button,
// so the still-inert page dropped that focus and Safari, which doesn't focus
// a clicked button, left it nowhere (ffa493b09)
test('focus returns to the header’s Search button after search closes', async ({
  page,
}) => {
  await page.setViewportSize({ height: 900, width: 1440 });
  await open(page);
  const button = page
    .getByRole('banner')
    .getByRole('button', { name: 'Search' });
  await button.click();
  await expect(field(page)).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(searchDialog(page)).toBeHidden();
  await expect(button).toBeFocused();
});
