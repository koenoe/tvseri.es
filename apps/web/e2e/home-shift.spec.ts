import { expect, type Page, test } from '@playwright/test';

import { TOLERANCE } from './helpers/parity';
import { setLibraryHint, signInAs, stubFault } from './helpers/session';

/**
 * On an If you liked X day a viewer with an empty library gets the toy, not
 * that card: the pre-paint `data-home="new"` hint must hold the toy's
 * placeholder, or the slot changed height when it streamed in (43px at 1440
 * for Where are they set?: 9863eaf58 on redesign-local-history). The day is
 * pinned through `/dev/home?day=` (served in the e2e build only).
 */

/** Tue 10 Nov 2026: If you liked X signed in, Where are they set? signed out */
const IF_YOU_LIKED_DAY = '/dev/home?day=2026-11-10';

/** The first visible element that matches, its size and name */
const visibleBox = (page: Page, selector: string, attribute: string) =>
  page.evaluate(
    ([css, name]) => {
      const element = [...document.querySelectorAll(css)].find(
        (candidate) => candidate.getClientRects().length > 0,
      );
      if (!element) {
        return null;
      }
      const rect = element.getBoundingClientRect();
      return {
        height: Math.round(rect.height),
        name: element.getAttribute(name),
        width: Math.round(rect.width),
      };
    },
    [selector, attribute] as const,
  );

test.use({ viewport: { height: 900, width: 1440 } });

test('a new viewer holds the toy’s box on an If you liked day, not that card’s', async ({
  context,
  page,
}) => {
  await signInAs(context, 'nina');
  await setLibraryHint(context, 'nina', []);
  // what the pre-paint script sets on `/` for a viewer whose library is
  // empty (`htmlHints.ts`); `/dev/home` is not `/`, so it is set here
  // (the document has no <html> yet when this runs: watch for it too)
  await context.addInitScript(() => {
    const mark = () => {
      const root = document.documentElement;
      if (root && root.getAttribute('data-home') !== 'new') {
        root.setAttribute('data-home', 'new');
      }
    };
    new MutationObserver(mark).observe(document, {
      attributeFilter: ['data-home'],
      attributes: true,
      childList: true,
      subtree: true,
    });
    mark();
  });
  // a new viewer has no show to start If you liked X from (the stub's
  // card is the same for everyone), and the viewer's holes take a while
  await stubFault('nina', {
    body: { items: [], source: null },
    includes: '/me/home/if-you-liked',
    mode: 'answer',
  });
  await stubFault('nina', { delayMs: 4000, mode: 'slow', path: '/me' });
  // not to `load`: that waits for the whole stream, the holes filled
  await page.goto(IF_YOU_LIKED_DAY, { waitUntil: 'commit' });

  const placeholder = page.locator('[data-placeholder^="toy"]:visible');
  await expect(placeholder).toHaveCount(1, { timeout: 30_000 });
  const held = await visibleBox(
    page,
    '[data-placeholder^="toy"]',
    'data-placeholder',
  );
  // the shared card (hidden for a signed-in viewer) stays in the shell
  // until the viewer's own replaces it
  await expect(
    page.locator('[data-slot="toy"]').filter({ visible: true }),
  ).toBeVisible({ timeout: 30_000 });
  const loaded = await visibleBox(page, '[data-slot^="toy"]', 'data-slot');
  console.log(
    `new viewer, If you liked day: held ${JSON.stringify(held)} loaded ${JSON.stringify(loaded)}`,
  );
  expect(held?.name).toBe('toy');
  expect(loaded?.name).toBe('toy');
  expect(
    Math.abs((held?.height ?? 0) - (loaded?.height ?? 0)),
  ).toBeLessThanOrEqual(TOLERANCE);
});
