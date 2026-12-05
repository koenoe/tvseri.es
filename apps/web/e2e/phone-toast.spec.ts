import { open } from './helpers';
import { signInAs } from './helpers/session';
import { devices, expect, test } from './helpers/test';
import { untilStable } from './helpers/viewport';

/**
 * Phones: a mark from the episode sheet's record stub, which is docked at
 * the bottom, raises the toast above the stub instead of covering its
 * controls (f25cdc9ac).
 */
const { defaultBrowserType: _browser, ...iPhone } = devices['iPhone 15'];
test.use(iPhone);

test('the mark toast sits above the episode sheet’s record stub', async ({
  context,
  page,
}) => {
  await signInAs(context, 'alex');
  // hydrated: a click on the server-drawn sheet before it does nothing
  await open(page, '/136315/the-bear?season=3&episode=6');
  const dialog = page.getByRole('dialog');
  await dialog
    .getByRole('button', { name: /Mark watched \(just now\)/ })
    .click();
  const toast = page.locator('[data-sonner-toast]');
  await expect(toast).toBeVisible();
  // the toast's rise is over: no transition left running on it (a stalled
  // frame on a slow runner looked still to a box read alone), then still
  await expect
    .poll(() =>
      toast.evaluate((node) => node.getAnimations({ subtree: true }).length),
    )
    .toBe(0);
  await untilStable(() => toast.boundingBox(), {
    message: 'the toast rises and stops',
  });
  const stub = await dialog.locator('[data-record-stub]').boundingBox();
  const box = await toast.boundingBox();
  expect(stub && box).toBeTruthy();
  if (stub && box) {
    expect(box.y + box.height).toBeLessThanOrEqual(stub.y);
  }
  // Its two actions stack under the message, inside the card: Undo stuck
  // 4px out of the card's right edge on every phone (iPhone Duo, 466)
  const card = toast.locator('> div');
  const cardBox = await card.boundingBox();
  const undo = await card.getByRole('button', { name: 'Undo' }).boundingBox();
  expect(cardBox && undo).toBeTruthy();
  if (cardBox && undo) {
    expect(undo.x + undo.width).toBeLessThanOrEqual(cardBox.x + cardBox.width);
  }
});
