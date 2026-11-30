import { expect, type Page, test } from '@playwright/test';

import { untilStable } from './helpers/viewport';

/**
 * The episode modal → a face → the person page → Back (The Bear's S01E02,
 * guest Oliver Platt, 17485 in the stub).
 *
 * - The faces link to the person's canonical URL: a bare `/person/17485`
 *   redirected in the stream, and until the redirect landed the page showed
 *   nothing.
 * - The show page waits hidden in the router's back/forward cache while the
 *   person page shows. It must not read the person page's URL ("no
 *   episode") and close the modal while hidden: Back brings the modal back
 *   open, and it still closes like any other time.
 */
const SHOW = '/136315/the-bear';
const PERSON = '/person/17485/oliver-platt';

const modal = (page: Page) => page.getByRole('dialog');

test('a face opens the person page, Back brings the modal back', async ({
  page,
}) => {
  await page.setViewportSize({ height: 720, width: 1280 });
  await page.goto('/');
  await page.goto(SHOW);
  await expect(page.locator('[data-placeholder]')).toHaveCount(0);
  const tile = page.getByRole('button', { name: /^Open S01E02 / });
  await tile.scrollIntoViewIfNeeded();
  await untilStable(() => page.evaluate(() => window.scrollY), {
    message: 'the scroll has landed',
  });
  await tile.click();
  await expect(modal(page)).toBeVisible();
  await expect(modal(page).locator('[data-opening]')).toHaveCount(0);

  const face = modal(page).getByRole('link', {
    name: "Oliver Platt as Uncle Jimmy 'Cicero' Kalinowski",
  });
  await expect(face).toHaveAttribute('href', PERSON);
  // the panel the modal opened with: if the hidden page closed the modal,
  // Back would reopen it as a new panel without this mark
  const panel = modal(page).locator('[data-dialog-scroller]');
  await panel.evaluate((element) => {
    element.setAttribute('data-kept', 'yes');
  });
  await face.click();
  await expect(page).toHaveURL(PERSON);
  await expect(page.getByTestId('route-person')).toBeVisible({
    timeout: 15_000,
  });

  await page.goBack();
  await expect(page).toHaveURL(/\?season=1&episode=2$/);
  await expect(modal(page)).toBeVisible();
  await expect(panel).toHaveAttribute('data-kept', 'yes');
  await expect(modal(page).locator('[data-opening]')).toHaveCount(0);
  expect(await modal(page).evaluate((node) => node.matches(':modal'))).toBe(
    true,
  );
  expect(
    await page.evaluate(() => document.documentElement.style.overflow),
  ).toBe('hidden');

  // and it still closes like any other time: back to the entry before it
  await page.keyboard.press('Escape');
  await expect(modal(page)).toBeHidden();
  await expect(page).toHaveURL(new RegExp(`${SHOW}$`));
  await expect(tile).toBeFocused();
  expect(
    await page.evaluate(() => document.documentElement.style.overflow),
  ).toBe('');
});
