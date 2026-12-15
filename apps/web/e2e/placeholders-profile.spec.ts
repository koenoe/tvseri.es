import {
  type Box,
  expectParity,
  expectSameBox,
  type Parity,
  parityTable,
} from './helpers/parity';
import {
  measureNoScriptParity,
  VIEWPORTS,
  type ViewportName,
} from './helpers/placeholders';
import { setUpNextHint, signInAs, stubFault } from './helpers/session';
import { answerTmdbImages, expect, test } from './helpers/test';

// Shell mechanism: JavaScript off (`helpers/placeholders.ts`): the fallback depends on viewer hints a pre-paint script sets, so it is read raw.

/**
 * Placeholder parity for the profile and its sub-pages (see
 * helpers/placeholders.ts): every fallback is the box of what replaces it,
 * and nothing shifts when the content arrives. One check per page type.
 * Read-only: the viewers only read.
 */

const OWNER_BLOCKS = [
  'profile-identity',
  'profile-blocks',
  'up-next',
  'almost-done',
  'season-ledger',
  'paused',
  'out-now',
  'catching-up',
  'coming-up',
  'from-your-circle',
  'favourites',
  'recently-watched',
  'profile-tail',
] as const;

const VISITOR_BLOCKS = [
  'profile-identity',
  'profile-blocks',
  'watching-now',
  'you-both-watch',
  'also-watching',
  'where-your-tastes-split',
  'favourites',
  'profile-tail',
] as const;

/** Every page type at 1440; the busy overview on a phone too (its sidebar sits above it) */
const SIZES: ReadonlyArray<ViewportName> = ['desktop', 'phone'];

/**
 * The sidebar: the identity (the layout's), the overview's blocks under it
 * (its `@aside`; on a phone someone else's match card) and its last blocks
 * (`@tail`, the page's end below lg)
 */
const SIDEBAR = [
  'profile-identity',
  'profile-blocks',
  'your-match',
  'profile-tail',
];

/**
 * The overview's blocks without the sidebar: its height follows the data
 * (a long handle is smaller, a long year sentence wraps, the match card's
 * proof names long titles). Below lg its top part is above the overview,
 * so the blocks are compared after its difference in height: the bottom of
 * the identity, or of someone else's match card (the `@aside` frame has no
 * box there).
 */
const sidebarAbove = (viewport: ViewportName) =>
  VIEWPORTS[viewport].width < 1024;

/** Below lg the `@aside` frame has no box: someone else's match card is measured instead */
const onScreen = (
  names: ReadonlyArray<string>,
  viewport: ViewportName,
  viewer: 'owner' | 'visitor',
): ReadonlyArray<string> =>
  sidebarAbove(viewport)
    ? names.flatMap((name) =>
        name !== 'profile-blocks'
          ? [name]
          : viewer === 'visitor'
            ? ['your-match']
            : [],
      )
    : names;

function belowTheSidebar(parity: Parity, viewport: ViewportName): Parity {
  const last = !sidebarAbove(viewport)
    ? 'profile-blocks'
    : 'your-match' in parity.placeholders
      ? 'your-match'
      : 'profile-identity';
  const placeholder = parity.placeholders[last];
  const slot = parity.slots[last];
  const dy =
    sidebarAbove(viewport) && placeholder && slot
      ? slot.y + slot.height - (placeholder.y + placeholder.height)
      : 0;
  const without = (boxes: Readonly<Record<string, Box>>) =>
    Object.fromEntries(
      Object.entries(boxes).filter(([name]) => !SIDEBAR.includes(name)),
    );
  return {
    ...parity,
    placeholders: without(parity.placeholders),
    slots: Object.fromEntries(
      Object.entries(without(parity.slots)).map(([name, box]) => [
        name,
        { ...box, y: box.y - dy },
      ]),
    ),
  };
}

for (const viewport of SIZES) {
  test.describe(`profile placeholders at ${VIEWPORTS[viewport].width}px`, () => {
    // The placeholders are the capped lanes of an established library
    // (overflow and caps): every lane full to its cap, with its Show all
    // foot. The sidebar follows the
    // handle's length and the year's sentence, so it is asserted on the
    // page below; below lg it sits above the overview, and the
    // blocks are compared after its difference. Between md and xl a block's
    // height steps with the width its rows wrap at; the placeholders are the
    // lanes' own rows, so they wrap with them at every width.
    test('your own overview, a busy library', async ({ browser }) => {
      const measured = await measureNoScriptParity(browser, {
        names: onScreen(OWNER_BLOCKS, viewport, 'owner'),
        path: '/u/marathonwatcher-2026',
        viewer: 'marathonwatcher-2026',
        viewport,
      });
      expectParity(belowTheSidebar(measured, viewport), { maxShift: 0.02 });
    });

    // 6 Dec 2026: Watching's filter row arrived under a ghost without one
    // and moved the grid down. Its Status pill sits on the title row, shorter
    // than the title's line: when it lands, nothing below it moves, yours or
    // someone else's
    if (viewport === 'phone') {
      for (const viewer of ['mira', 'alex'] as const) {
        test(`Watching’s Status moves nothing (/u/mira/library/watching as ${viewer})`, async ({
          browser,
        }) => {
          const measured = await measureNoScriptParity(browser, {
            names: ['library-toolbar', 'library-grid'],
            path: '/u/mira/library/watching',
            viewer,
            viewport,
            visitor: viewer !== 'mira',
          });
          // mira's 8 series are fewer than the ghost's full first page
          expectParity(measured, {
            heightTolerance: Number.POSITIVE_INFINITY,
            maxShift: 0.02,
          });
        });
      }
    }

    if (viewport !== 'desktop') {
      return;
    }

    // The calendar: the month's panel is exact (six weeks always); the page
    // keeps its frame (No date yet's length is the data's)
    test('your calendar: the month is exact, the page keeps its frame', async ({
      browser,
    }) => {
      const measured = await measureNoScriptParity(browser, {
        names: ['calendar', 'calendar-month'],
        path: '/u/alex/calendar',
        viewer: 'alex',
        viewport,
      });
      expectParity(measured, { maxShift: 0.02, names: ['calendar-month'] });
      expectParity(measured, {
        heightTolerance: Number.POSITIVE_INFINITY,
        ignoreShift: true,
        names: ['calendar'],
      });
    });

    test('someone else’s overview', async ({ browser }) => {
      const measured = await measureNoScriptParity(browser, {
        names: onScreen(VISITOR_BLOCKS, viewport, 'visitor'),
        path: '/u/juno',
        viewer: 'alex',
        viewport,
        visitor: true,
      });
      expectParity(measured, { maxShift: 0.02 });
    });

    // The card keeps the level's lines without a level too (nina and alex
    // share too few shows), so its placeholder is exact either way
    test('someone else’s match card without a level', async ({ browser }) => {
      const measured = await measureNoScriptParity(browser, {
        names: ['your-match'],
        path: '/u/alex',
        viewer: 'nina',
        viewport,
        visitor: true,
      });
      expectParity(measured, { names: ['your-match'], sizeOnly: true });
    });

    // nina has nothing in progress and no services: her identity keeps Watches
    // on's row (blank), while empty Watching now collapses to its compact
    // EmptyState height (#1021) instead of holding the full hero card height.
    // A first visit: nothing here knows it will be empty, so the card's
    // placeholder gives way to the shorter line (the next visit's hint below)
    test('someone else’s overview with nothing in progress and no services, a first visit', async ({
      browser,
    }) => {
      const names = ['profile-identity', 'watching-now'];
      const measured = await measureNoScriptParity(browser, {
        names,
        path: '/u/nina',
        viewer: 'alex',
        viewport,
        visitor: true,
      });
      console.log(parityTable(measured, '/u/nina as a visitor'));
      expectParity(measured, {
        ignoreShift: true,
        names: ['profile-identity'],
      });
      const ph = measured.placeholders['watching-now'];
      const slot = measured.slots['watching-now'];
      expect(ph).toBeDefined();
      expect(slot).toBeDefined();
      if (ph && slot) {
        expectSameBox('watching-now', ph, slot, { positionOnly: true });
        expect(Math.abs(slot.width - ph.width)).toBeLessThanOrEqual(2);
        expect(slot.height).toBeLessThan(ph.height);
      }
    });

    // 15 Dec 2026: the visit after, the hint (`data-up-next`) draws the empty
    // line as the placeholder, so nothing moves
    test('someone else’s overview with nothing in progress, seen here before', async ({
      browser,
    }) => {
      const measured = await measureNoScriptParity(browser, {
        hints: { 'data-up-next': 'empty' },
        names: ['profile-identity', 'watching-now'],
        path: '/u/nina',
        prepare: (context) => setUpNextHint(context, 'alex', ['nina']),
        viewer: 'alex',
        viewport,
        visitor: true,
      });
      expectParity(measured, { maxShift: 0.02 });
    });

    // The Library: a full first page (24 shows) is exact, and its parts each
    // match their ghosts (skeletons mirror the content): the toolbar, the
    // first tile's poster, title and meta rows, the shelf nav (from lg)
    test('the Library is its first page, part by part (watchlist)', async ({
      browser,
    }) => {
      const measured = await measureNoScriptParity(browser, {
        names: ['library-grid', 'library-toolbar', 'library-tile', 'shelf-nav'],
        path: '/u/alex/library/watchlist',
        viewer: 'alex',
        viewport,
      });
      expectParity(measured, { maxShift: 0.02 });
    });

    // 5 Dec 2026: a refresh of a shelf left out at 0 moved every shelf
    // under it. The shelf on screen is always a row, so its ghost draws it
    // too, even one left out at 0 (a visitor's ghost leaves out Stopped)
    test('the nav’s ghost has the shelf on screen (/u/alex/library/stopped as nina)', async ({
      browser,
    }) => {
      const measured = await measureNoScriptParity(browser, {
        names: ['shelf-nav'],
        path: '/u/alex/library/stopped',
        viewer: 'nina',
        viewport,
        visitor: true,
      });
      expectParity(measured, { maxShift: 0.02 });
    });

    // Data-dependent length: the diary's frame and width are exact (its
    // first month header and day rows use the diary's own boxes; later
    // months follow the data); Jump to's column too (from lg)
    test('history keeps its frame and width', async ({ browser }) => {
      // Jump to is the sidebar's from lg; below it opens as a sheet
      const names = sidebarAbove(viewport)
        ? ['history-diary']
        : ['history-diary', 'history-jump'];
      const measured = await measureNoScriptParity(browser, {
        names,
        path: '/u/alex/history',
        viewer: 'alex',
        viewport,
      });
      for (const name of names) {
        const placeholder = measured.placeholders[name];
        const slot = measured.slots[name];
        expect(placeholder, name).toMatchObject({
          width: slot?.width,
          x: slot?.x,
          y: slot?.y,
        });
      }
    });

    // Circle: the page's frame is exact (its length is the
    // number of people) and so is a row, ring, three lines and a button
    test('your Circle keeps its frame; a row is exact', async ({ browser }) => {
      const measured = await measureNoScriptParity(browser, {
        names: ['circle', 'circle-row'],
        path: '/u/alex/circle',
        viewer: 'alex',
        viewport,
      });
      expectParity(measured, {
        heightTolerance: Number.POSITIVE_INFINITY,
        ignoreShift: true,
        names: ['circle'],
      });
      expectParity(measured, { maxShift: 0.02, names: ['circle-row'] });
    });
  });
}

/**
 * Get started's failure is the profile's centred card over the block's ghost
 * (each "didn't load" look fits its context), so a failure keeps the
 * block's size. nina is a new user; her watchlist read fails, which the
 * block reads for the shows Pick one borrowed, to make it throw
 * (a failed or broken Get started read only hides the block). Both the live
 * card and its ghost draw the eight "Already seen" posters, so every step
 * and the block match. At 390 (69a75a3fc: on a phone
 * the ghost's service chips wrapped unlike the real ones and its head
 * overflowed the column).
 */
for (const viewport of ['phone'] as const) {
  test(`Get started fails into its own ghost at ${VIEWPORTS[viewport].width}px`, async ({
    browser,
  }) => {
    const measure = async (attribute: 'data-placeholder' | 'data-slot') => {
      const context = await browser.newContext({
        viewport: VIEWPORTS[viewport],
      });
      await answerTmdbImages(context);
      await signInAs(context, 'nina');
      const page = await context.newPage();
      await page.goto('/u/nina');
      const section = page.locator(`[${attribute}="get-started"]`);
      // a failed block's ghost only holds the space: hidden under the card
      if (attribute === 'data-placeholder') {
        await expect(section).toBeAttached();
      } else {
        await expect(section).toBeVisible();
      }
      if (attribute === 'data-placeholder') {
        await expect(
          page
            .getByRole('alert')
            .filter({ hasText: 'Get started didn’t load.' }),
        ).toBeVisible();
      }
      const boxes = await page.evaluate((name) => {
        const block = document.querySelector(`[${name}="get-started"]`);
        const top = block?.getBoundingClientRect().top ?? 0;
        const box = (selector: string) => {
          const element = document.querySelector(selector);
          const rect = element?.getBoundingClientRect();
          return rect ? { height: rect.height, y: rect.top - top } : null;
        };
        return {
          grid: box(`[${name}="get-started-step-2"] .grid`),
          section: box(`[${name}="get-started"]`),
          step1: box(`[${name}="get-started-step-1"]`),
          step2: box(`[${name}="get-started-step-2"]`),
          step3: box(`[${name}="get-started-step-3"]`),
        };
      }, attribute);
      await context.close();
      return boxes;
    };
    const loaded = await measure('data-slot');
    await stubFault('nina', { includes: '/list/watchlist', mode: '500' });
    const ghost = await measure('data-placeholder');
    const posters = ghost.grid?.height ?? 0;
    expect(posters).toBeGreaterThan(0);
    expect(loaded.grid?.height ?? 0).toBeGreaterThan(0);
    expect(
      Math.abs((ghost.step1?.y ?? 0) - (loaded.step1?.y ?? 0)),
    ).toBeLessThanOrEqual(2);
    expect(
      Math.abs((ghost.step1?.height ?? 0) - (loaded.step1?.height ?? 0)),
    ).toBeLessThanOrEqual(2);
    expect(
      Math.abs((ghost.step2?.height ?? 0) - (loaded.step2?.height ?? 0)),
    ).toBeLessThanOrEqual(2);
    expect(
      Math.abs((ghost.step3?.height ?? 0) - (loaded.step3?.height ?? 0)),
    ).toBeLessThanOrEqual(2);
    expect(
      Math.abs((ghost.section?.height ?? 0) - (loaded.section?.height ?? 0)),
    ).toBeLessThanOrEqual(2);
  });
}
