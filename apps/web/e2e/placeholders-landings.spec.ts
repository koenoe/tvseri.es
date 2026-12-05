import { expectParity, parityTable } from './helpers/parity';
import { namedViewports } from './helpers/placeholders';
import { measureParity } from './helpers/shellParity';
import { expect, test } from './helpers/test';

// Shell mechanism: `instant()` (`helpers/shellParity.ts`); a landing nobody has visited has its whole body as one fallback, which `instant()` holds.

/**
 * Placeholder parity for the Discover landings (`helpers/shellParity.ts`).
 * Only country and language keep one seed, so each is loaded with a slug
 * nobody has visited: its shell is the whole page's placeholder, every
 * section in order at its real size, and the content that replaces it must
 * land in the same boxes with nothing shifting (3fe25a666: each landing
 * type's shell left out sections and the footer jumped). Genre, theme,
 * network and decade prerender every slug (`everyLanding`): neither a load
 * nor a navigation of theirs shows the fallback.
 *
 * `position`: sections whose place and width are compared but not their
 * height, because the stub holds fewer shows than a real landing (a row
 * Country drops under three new shows; Korean has five wall cards, not
 * eight). The skeleton is sized for a real landing's count.
 *
 * `inner`: blocks inside a section whose ghost is built from the loaded
 * block's own layout: their place and width are compared, not the height,
 * which follows the text (a reason on one line or two).
 */
const LANDINGS = [
  { names: ['start'], path: '/country/jp', position: ['landing-rows'] },
  {
    inner: ['wall-card'],
    names: [],
    path: '/language/ko',
    position: ['landing-rows', 'wall'],
  },
] as const;

for (const viewport of namedViewports('desktop')) {
  test.describe(`landings ${viewport.name}`, () => {
    test.use({ viewport });

    for (const landing of LANDINGS) {
      test(landing.path, async ({ baseURL, page }) => {
        const parity = await measureParity(page, {
          baseURL,
          goto: () => page.goto(landing.path),
          ready: () =>
            expect(
              page.locator('[data-placeholder="landing-rows"]'),
            ).toBeVisible(),
          shot: `landing${landing.path.replaceAll('/', '-')}-${viewport.name}`,
        });
        console.log(parityTable(parity, `${landing.path} ${viewport.name}`));
        const position = [
          ...landing.position,
          ...('inner' in landing ? landing.inner : []),
        ];
        if (landing.names.length > 0) {
          expectParity(parity, { ignoreShift: true, names: landing.names });
        }
        for (const name of position) {
          const placeholder = parity.placeholders[name];
          const slot = parity.slots[name];
          expect(placeholder, `placeholder ${name}`).toBeDefined();
          for (const key of ['x', 'y', 'width'] as const) {
            expect(
              Math.abs((slot?.[key] ?? 0) - (placeholder?.[key] ?? 0)),
              `${name} ${key}`,
            ).toBeLessThanOrEqual(2);
          }
        }
      });
    }
  });
}
