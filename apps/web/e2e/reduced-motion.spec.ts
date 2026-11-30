import { expect, test } from '@playwright/test';

import { open } from './helpers';

/**
 * A visitor who asks for reduced motion (`prefers-reduced-motion: reduce`)
 * gets CSS transitions that keep only their fades and colours (globals.css):
 * no CSS rule followed the setting before 7c6092f40. Motion's side
 * (`MotionProvider`) and the rows' paging (`scrollBehavior`) are unit-tested.
 */

test.use({ reducedMotion: 'reduce', viewport: { height: 900, width: 1440 } });

test('a tile’s hover grow lands at once; CSS keeps only fades', async ({
  page,
}) => {
  await open(page, '/discover');
  const properties = await page.evaluate(() =>
    // the tiles' grow (`tileHover`)
    [
      ...document.querySelectorAll<HTMLElement>(
        'main [class*="hover:scale-10"]',
      ),
    ]
      .slice(0, 40)
      .map((link) => getComputedStyle(link).transitionProperty),
  );
  expect(properties.length).toBeGreaterThan(0);
  for (const list of properties) {
    expect(list).toContain('opacity');
    expect(list).not.toMatch(/\b(scale|translate|transform|rotate)\b/);
  }
});
