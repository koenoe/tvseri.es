import { expect, type Locator, type Page, test } from '@playwright/test';

import { expectHydrated } from './helpers';
import { signInAs } from './helpers/session';

/**
 * Hide from in progress (the Remote's H, `paused: 'hide'`) takes the show out
 * of every in-progress list on the page at once, without a reload, and the
 * toast's Undo puts it back in place. `kit` is partway through The Bear
 * (Next up S03E05), with Dexter: Resurrection after it.
 */

test.use({ viewport: { height: 900, width: 1440 } });

test.beforeEach(async ({ page }) => {
  await signInAs(page.context(), 'kit');
});

async function hideAndUndo(page: Page, block: Locator, hero: () => Locator) {
  await expect(hero().getByText('S03E05', { exact: true })).toBeVisible();
  await block
    .getByRole('button', { name: /^More actions for The Bear/ })
    .filter({ visible: true })
    .first()
    .click();
  await page.getByRole('menuitem', { name: /Hide from in progress/ }).click();

  // at once: The Bear leaves, the next show takes its place
  await expect(block.getByText('S03E05', { exact: true })).toHaveCount(0);
  await expect(
    block.getByRole('button', { name: /^More actions for The Bear/ }),
  ).toHaveCount(0);
  await expect(
    block.getByRole('link', { name: /^Dexter: Resurrection/ }).first(),
  ).toBeVisible();
  await expect(page.getByText('Hidden from in progress')).toBeVisible();

  // Undo: back where it was
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(hero().getByText('S03E05', { exact: true })).toBeVisible();
}

test('H on Home’s Continue watching hides the show at once; Undo restores it', async ({
  page,
}) => {
  await page.goto('/');
  const section = page.locator('[data-slot="continue"]');
  await hideAndUndo(page, section, () => section.locator('article').first());
});

test('H on the profile’s Up next hides the show at once; Undo restores it', async ({
  page,
}) => {
  await page.goto('/u/kit');
  const block = page.locator('section[aria-labelledby="up-next"]');
  await hideAndUndo(page, block, () => block.locator('article').first());
});

// The Up next tile cross-fades to the next show: focus left on the leaving
// copy's ⋯ (inert) would fall to the page; it moves to the new tile's ⋯
test('hidden by keyboard, focus lands on the next show’s ⋯', async ({
  page,
}) => {
  await page.goto('/');
  const tile = () =>
    page.locator('[data-slot="continue"] [data-cross-fade]:not([inert])');
  await expect(tile().getByText('S03E05', { exact: true })).toBeVisible();
  const more = tile().getByRole('button', {
    name: /^More actions for The Bear/,
  });
  // the tile streams in after the page and hydrates after it shows: Enter on
  // a control React hasn't hydrated yet is dropped (seen under full-suite load)
  await expectHydrated(more);
  await more.focus();
  await page.keyboard.press('Enter');
  await page.getByRole('menuitem', { name: /Hide from in progress/ }).focus();
  await page.keyboard.press('Enter');
  await expect(page.getByText('Hidden from in progress')).toBeVisible();
  await expect(
    tile().getByRole('button', { name: /^More actions for Dexter/ }),
  ).toBeFocused();
});
