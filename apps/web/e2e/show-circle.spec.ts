import { VIEWPORTS } from './helpers/placeholders';
import { setCircleHint, setLibraryHint, signInAs } from './helpers/session';
import { expect, test } from './helpers/test';

/**
 * Your circle on the show page (the stub's circle: `fixtures/show-circle.ts`).
 * What the line names, the sheet "+N in your circle" opens and the links to
 * profiles are `circle/YourCircleRow.test.tsx`'s; its parity is
 * `placeholders-show.spec.ts`'s.
 */

/**
 * Long usernames give way, never the opener (the stub's heavy profile: 20
 * people with 33-character names). The card on a phone is the tightest
 * place: its library known and the show not started, the Seen-before card
 * holds the row. A name that can't fit ends in an ellipsis.
 */
test('long names give way, "+N in your circle" stays whole (card, phone)', async ({
  context,
  page,
}) => {
  await page.setViewportSize(VIEWPORTS.phone);
  await signInAs(context, 'marathonwatcher-2026');
  await setCircleHint(context, 'marathonwatcher-2026', [136315]);
  await setLibraryHint(context, 'marathonwatcher-2026', []);
  await page.goto('/136315/the-bear');

  const circle = page.getByRole('group', { name: 'Your circle' });
  await expect(circle).toBeVisible();
  const inCard = await circle.evaluate(
    (row) => row.closest('[data-prompt]') !== null,
  );
  expect(inCard).toBe(true);

  const opener = circle.getByRole('button');
  await expect(opener).toHaveAccessibleName(/^\+\d+ in your circle$/);
  // its words inside it, and it inside the row (its hit area's reach
  // is outside its box on purpose, so not its scroll width)
  const openerWhole = await opener.evaluate((button) => {
    const words = button.firstElementChild?.getBoundingClientRect();
    const box = button.getBoundingClientRect();
    const row = button.closest('[role="group"]')?.getBoundingClientRect();
    return (
      words !== undefined &&
      row !== undefined &&
      words.right <= box.right + 0.5 &&
      box.right <= row.right + 0.5
    );
  });
  expect(openerWhole).toBe(true);

  const name = circle.getByRole('link').first().locator('span');
  const cut = await name.evaluate(
    (text) => text.scrollWidth > text.clientWidth,
  );
  expect(cut).toBe(true);
});
