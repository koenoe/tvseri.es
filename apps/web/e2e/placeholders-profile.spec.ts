import { SHELVES_HINT_KEY } from '../src/lib/viewer/htmlHints';
import {
  type Box,
  expectParity,
  type Parity,
  parityTable,
} from './helpers/parity';
import {
  measureNoScriptParity,
  VIEWPORTS,
  type ViewportName,
} from './helpers/placeholders';
import {
  setShelvesHint,
  signInAs,
  stubApiAs,
  stubFault,
} from './helpers/session';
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

    // nina has nothing in progress and no services: her empty Watching now
    // is the card's size, and the identity keeps Watches on's row (blank)
    test('someone else’s overview with nothing in progress and no services', async ({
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
      expectParity(measured, { maxShift: 0.02, names });
    });

    // The Library: a full first page (24 shows) is exact, and its parts each
    // match their ghosts (skeletons mirror the content): the toolbar, the
    // first tile's poster, title and meta rows, the shelf nav (from lg)
    for (const shelf of ['watchlist', 'up-to-date']) {
      test(`the Library is its first page, part by part (${shelf})`, async ({
        browser,
      }) => {
        const measured = await measureNoScriptParity(browser, {
          names: [
            'library-grid',
            'library-toolbar',
            'library-tile',
            'shelf-nav',
          ],
          path: `/u/alex/library/${shelf}`,
          viewer: 'alex',
          viewport,
        });
        expectParity(measured, { maxShift: 0.02 });
      });
    }

    // 5 Dec 2026: a refresh of Snoozed moved every shelf under it. The
    // shelf on screen is always a row, so its ghost draws it too, even one
    // left out at 0 (alex's Snoozed is empty; a visitor's ghost leaves out
    // Stopped)
    for (const { path, viewer } of [
      { path: '/u/alex/library/snoozed', viewer: 'alex' },
      { path: '/u/alex/library/stopped', viewer: 'nina' },
    ] as const) {
      test(`the nav's ghost has the shelf on screen (${path} as ${viewer})`, async ({
        browser,
      }) => {
        const measured = await measureNoScriptParity(browser, {
          names: ['shelf-nav'],
          path,
          viewer,
          viewport,
          visitor: viewer !== 'alex',
        });
        expectParity(measured, { maxShift: 0.02 });
      });
    }

    // Your own shelves left out at 0 are the counts' to say: the ghost draws
    // the ones the nav drew on your last visit here (the shelves hint)
    test('your nav’s ghost has the shelves it drew last time (a snooze, a stop)', async ({
      browser,
    }) => {
      const snoozed = await stubApiAs('alex', '/me/series/990005/prefs', {
        body: { paused: 'snooze' },
        method: 'PATCH',
      });
      expect(snoozed.ok).toBe(true);
      // a first visit writes the hint the next first paint reads
      const visit = await browser.newContext({
        viewport: VIEWPORTS[viewport],
      });
      await signInAs(visit, 'alex');
      const page = await visit.newPage();
      await page.goto('/u/alex/library/watchlist');
      await expect
        .poll(() =>
          page.evaluate(
            (key) => JSON.parse(localStorage.getItem(key) ?? 'null')?.s,
            SHELVES_HINT_KEY,
          ),
        )
        .toBe('stopped snoozed');
      await visit.close();
      const measured = await measureNoScriptParity(browser, {
        hints: { 'data-shelves': 'snoozed stopped' },
        names: ['shelf-nav'],
        path: '/u/alex/library/watchlist',
        prepare: (context) =>
          setShelvesHint(context, 'alex', ['snoozed', 'stopped']),
        viewer: 'alex',
        viewport,
      });
      console.log(parityTable(measured, 'alex’s nav with a snooze'));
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
 * (a failed or broken Get started read only hides the block). The stub offers her no posters to mark as
 * seen, the ghost draws the common eight, so step 2 differs by exactly the
 * poster grid and everything else is exact. At 390 (69a75a3fc: on a phone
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
    // the heading, the intro and step 1 sit exactly where they will
    expect(
      Math.abs((ghost.step1?.y ?? 0) - (loaded.step1?.y ?? 0)),
    ).toBeLessThanOrEqual(2);
    expect(
      Math.abs((ghost.step1?.height ?? 0) - (loaded.step1?.height ?? 0)),
    ).toBeLessThanOrEqual(2);
    expect(
      Math.abs((ghost.step3?.height ?? 0) - (loaded.step3?.height ?? 0)),
    ).toBeLessThanOrEqual(2);
    // step 2 and the block differ by the eight posters only
    expect(
      Math.abs(
        (ghost.step2?.height ?? 0) - (loaded.step2?.height ?? 0) - posters,
      ),
    ).toBeLessThanOrEqual(2);
    expect(
      Math.abs(
        (ghost.section?.height ?? 0) - (loaded.section?.height ?? 0) - posters,
      ),
    ).toBeLessThanOrEqual(2);
  });
}
