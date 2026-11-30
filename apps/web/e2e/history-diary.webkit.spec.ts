import { expect, test } from '@playwright/test';

import { signInAs } from './helpers/session';

/**
 * Safari's half of History: "Newer" prepends a month without moving the day
 * you're reading (no CSS scroll anchoring in WebKit: the diary holds it
 * itself). A month loaded above was skipped off screen, and WebKit lost
 * the reader's place (765e91ce8).
 */

const PATH = '/u/marathonwatcher-2026/history';

for (const width of [390, 1440] as const) {
  test(`Newer holds the place in WebKit at ${width}px`, async ({
    context,
    page,
  }) => {
    await page.setViewportSize({ height: width < 500 ? 844 : 900, width });
    await signInAs(context, 'marathonwatcher-2026');
    await page.goto(`${PATH}?month=2024-03`);
    const march = page.getByRole('region', { exact: true, name: 'March 2024' });
    await expect(march).toBeVisible();

    const before = await page.evaluate(() => {
      const day = [...document.querySelectorAll('[data-diary-day]')].find(
        (element) => element.getBoundingClientRect().bottom > 0,
      );
      return {
        key: day?.querySelector('time')?.getAttribute('datetime') ?? '',
        top: day?.getBoundingClientRect().top ?? 0,
      };
    });
    await page.getByRole('button', { name: 'Newer: April 2024' }).click();
    await page.waitForURL(`**${PATH}?month=2024-04`);
    const after = await page.evaluate(
      (key) =>
        document
          .querySelector(`time[datetime="${key}"]`)
          ?.closest('[data-diary-day]')
          ?.getBoundingClientRect().top ?? 0,
      before.key,
    );
    expect(Math.abs(after - before.top)).toBeLessThanOrEqual(2);
  });
}
