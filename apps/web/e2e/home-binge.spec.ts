import { expectHydrated } from './helpers';
import { expect, type Page, test } from './helpers/test';

/**
 * The Binge calculator, the feature of Mon 9 Nov 2026, pinned through
 * `/dev/home?day=` (served in the e2e build only). The stub
 * (`fixtures/home/feature.ts`) offers Dark, The Wire, Peaky Blinders and
 * Fleabag. The viewer's tonight is pinned to Thu 3 Dec 2026, so the plan's
 * dates are known.
 */
const DAY = '/dev/home?day=2026-11-09';

const card = (page: Page) =>
  page.getByRole('region', { name: 'Binge calculator' });

test('Another show steps through the day’s shows and back round; a switch moves the date and the ladder', async ({
  page,
}) => {
  await page.clock.setFixedTime(new Date('2026-12-03T12:00:00'));
  await page.goto(DAY);
  const region = card(page);
  const ladder = region.getByRole('list', {
    name: 'When each season is done',
  });
  // Dark, 26 episodes at 2 a night from tonight
  await expect(region.getByText('Tue Dec 15')).toBeVisible();
  await expect(ladder.getByRole('listitem')).toHaveCount(3);
  await expect(ladder).toContainText('Season 3 done December 15, 2026');

  const another = region.getByRole('button', { name: /^Another series/ });
  await expectHydrated(another);
  await another.click();
  await expect(
    region.getByRole('link', { name: 'Open The Wire' }),
  ).toBeVisible();
  await expect(ladder.getByRole('listitem')).toHaveCount(5);

  const weekends = region.getByRole('button', {
    exact: true,
    name: 'Weekends',
  });
  await weekends.click();
  await expect(weekends).toHaveAttribute('aria-pressed', 'true');
  // 60 episodes, 2 a night, 30 weekend nights from Sat Dec 5
  await expect(region.getByText('Sun Mar 14, 2027')).toBeVisible();

  // Peaky Blinders, Fleabag, then round to Dark
  await another.click();
  await another.click();
  await another.click();
  await expect(region.getByRole('link', { name: 'Open Dark' })).toBeVisible();
});
