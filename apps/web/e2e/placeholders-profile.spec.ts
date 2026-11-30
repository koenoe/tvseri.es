import { expect, test } from '@playwright/test';
import { type Box, expectParity, type Parity } from './helpers/parity';
import {
  measureNoScriptParity,
  VIEWPORTS,
  type ViewportName,
} from './helpers/placeholders';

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

/** Every page type at 1440; the busy overview on a phone too */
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

    if (viewport !== 'desktop') {
      return;
    }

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

    // The Library: a full first page (24 shows) is exact, and its parts each
    // match their ghosts (skeletons mirror the content): the toolbar, the
    // first tile's poster, title and meta rows, the shelf nav (from lg)
    test('the Library is its first page, part by part', async ({ browser }) => {
      const measured = await measureNoScriptParity(browser, {
        names: ['library-grid', 'library-toolbar', 'library-tile', 'shelf-nav'],
        path: '/u/alex/library/watchlist',
        viewer: 'alex',
        viewport,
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
