import type { BrowserContext } from '@playwright/test';
import { type Overview, SETUP_PARTS, type SetupPart } from '@tvseri.es/schemas';

import { LANES_HINT_KEY } from '@/lib/viewer/htmlHints';
import { SETUP_HINT_KEY } from '@/lib/viewer/setupHintKey';
import { storedHint } from './helpers/hints';
import {
  type Box,
  expectParity,
  expectSameBox,
  forgetShifts,
  type Parity,
  parityTable,
  readShifts,
  SHIFT_OBSERVER,
} from './helpers/parity';
import {
  measureNoScriptParity,
  VIEWPORTS,
  type ViewportName,
} from './helpers/placeholders';
import {
  releaseHeld,
  type StubViewer,
  setUpNextHint,
  signInAs,
  stubApiAs,
  stubFault,
} from './helpers/session';
import {
  SETUP_ART_STEPS,
  setupAt,
  setupParityNames,
} from './helpers/setupSteps';
import { type Browser, expect, test } from './helpers/test';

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
  'setup',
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

/**
 * What the pre-paint script sets for an owner whose Finish setting up is
 * open: their profile, drawn once with JavaScript on, stores the hint
 * (`persistSetupHint`), and its next step names the placeholder's body lines
 * (`data-setup`, `htmlHints.ts`). The no-script shell can't run the script.
 */
async function setupHints(
  browser: Browser,
  viewer: StubViewer,
  viewport: ViewportName,
): Promise<
  Readonly<{
    hints: Readonly<Record<string, string>>;
    prepare: (context: BrowserContext) => Promise<void>;
  }>
> {
  const context = await browser.newContext({ viewport: VIEWPORTS[viewport] });
  await signInAs(context, viewer);
  const page = await context.newPage();
  // the first visit here holds the card back (no hint yet), but stores it
  await page.goto(`/u/${viewer}`);
  let step = '';
  let stored = '';
  await expect
    .poll(async () => {
      stored = await page.evaluate(
        (key) => window.localStorage.getItem(key) ?? '',
        SETUP_HINT_KEY,
      );
      const hint = stored ? JSON.parse(stored) : null;
      step = hint?.c ? String(hint.n) : '';
      return step;
    })
    .not.toBe('');
  await context.close();
  return {
    hints: { 'data-setup': step },
    // the live page is a returning visit: the script reads the stored hint
    prepare: async (live) => {
      await live.addInitScript(
        ([key, value]) => window.localStorage.setItem(key, value),
        [SETUP_HINT_KEY, stored] as const,
      );
    },
  };
}

/**
 * How the lanes stood on the viewer's last visit to `/u/<profile>`: one with
 * JavaScript on stores it (`persistLanesHint`), its rules fit the shell's
 * placeholders and the hint itself is there for the live page's script.
 */
async function lanesSeenBefore(
  browser: Browser,
  viewer: StubViewer,
  profile: string,
  viewport: ViewportName,
): Promise<
  Readonly<{
    prepare: (context: BrowserContext) => Promise<void>;
    rules: string;
  }>
> {
  const context = await browser.newContext({ viewport: VIEWPORTS[viewport] });
  await signInAs(context, viewer);
  const page = await context.newPage();
  await page.goto(`/u/${profile}`);
  let stored: Readonly<Record<string, unknown>> | null = null;
  await expect
    .poll(async () => {
      stored = await storedHint(page, LANES_HINT_KEY);
      return stored;
    })
    .not.toBeNull();
  await context.close();
  const hint = JSON.stringify(stored);
  return {
    prepare: async (live) => {
      await live.addInitScript(
        ([key, value]) => window.localStorage.setItem(key, value),
        [LANES_HINT_KEY, hint] as const,
      );
    },
    rules: JSON.parse(hint).p[profile],
  };
}

/**
 * 23 Dec 2026, the owner's own page: two episodes out, three series to catch
 * up on and more ahead than the lane shows, and nothing in the other three.
 * The busy placeholder had them in the other lanes, all full.
 */
async function halfEmptyOverview(viewer: StubViewer): Promise<void> {
  const overview: Overview = await (
    await stubApiAs(viewer, '/me/overview')
  ).json();
  const [run] = overview.catchingUp;
  await stubFault(viewer, {
    body: {
      ...overview,
      almostDone: { closest: null, items: [] },
      catchingUp: run
        ? [run, { ...run, seriesId: 1 }, { ...run, seriesId: 2 }]
        : [],
      ledger: null,
      paused: [],
    },
    mode: 'answer',
    path: '/me/overview',
  });
  await stubFault(viewer, {
    body: { shows: [] },
    mode: 'answer',
    path: '/me/ledger',
  });
}

const LANES = [
  'almost-done',
  'season-ledger',
  'paused',
  'out-now',
  'catching-up',
  'coming-up',
  'from-your-circle',
  'favourites',
  'recently-watched',
] as const;

const VISITOR_LANES = [
  'you-both-watch',
  'also-watching',
  'where-your-tastes-split',
] as const;

// What is empty, and which lane each block is in, isn't in the shell: the
// placeholder stands as the blocks stood here last (`laneGhostRules`), in two
// lanes, in one stack at 951 and on a phone
for (const viewport of ['desktop', 'foldable', 'phone'] as const) {
  test(`an overview seen here before moves nothing at ${VIEWPORTS[viewport].width}px`, async ({
    browser,
  }) => {
    await halfEmptyOverview('alex');
    const measured = await measureNoScriptParity(browser, {
      ...(await lanesSeenBefore(browser, 'alex', 'alex', viewport)),
      names: ['profile-identity', ...LANES],
      path: '/u/alex',
      viewer: 'alex',
      viewport,
    });
    console.log(parityTable(measured, `/u/alex seen before ${viewport}`));
    expectParity(belowTheSidebar(measured, viewport), { maxShift: 0.02 });
  });

  test(`someone else’s, seen here before, moves nothing at ${VIEWPORTS[viewport].width}px`, async ({
    browser,
  }) => {
    const seen = await lanesSeenBefore(browser, 'alex', 'nina', viewport);
    const names = [
      ...(sidebarAbove(viewport) ? ['your-match'] : []),
      ...VISITOR_LANES,
      'favourites',
    ];
    const measured = await measureNoScriptParity(browser, {
      hints: { 'data-up-next': 'empty' },
      names,
      path: '/u/nina',
      prepare: async (context) => {
        await seen.prepare(context);
        await setUpNextHint(context, 'alex', ['nina']);
      },
      rules: seen.rules,
      viewer: 'alex',
      viewport,
      visitor: true,
    });
    console.log(parityTable(measured, `/u/nina seen before ${viewport}`));
    const below = belowTheSidebar(measured, viewport);
    expectParity(below, { maxShift: 0.02, names: VISITOR_LANES });
    // hers are empty, which nothing here knew: they start where they will
    expectParity(below, {
      heightTolerance: Number.POSITIVE_INFINITY,
      names: ['favourites'],
    });
  });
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
    // marathonwatcher has no service connected, so Finish setting up sits
    // above Up next in its own hole, held as the script holds it
    test('your own overview, a busy library', async ({ browser }) => {
      const measured = await measureNoScriptParity(browser, {
        ...(await setupHints(browser, 'marathonwatcher-2026', viewport)),
        names: onScreen(OWNER_BLOCKS, viewport, 'owner'),
        path: '/u/marathonwatcher-2026',
        viewer: 'marathonwatcher-2026',
        viewport,
      });
      expectParity(belowTheSidebar(measured, viewport), { maxShift: 0.02 });
    });

    // A new member's card (nina), at each step on a phone, where its words
    // wrap most (the heading and body are the next step's), and at 1440,
    // where its art shows, the services grid and Watched's poster fan; her
    // empty Up next is its own spec's
    const setupSteps: ReadonlyArray<SetupPart> =
      viewport === 'phone' ? SETUP_PARTS : SETUP_ART_STEPS;
    for (const step of setupSteps) {
      test(`Finish setting up at ${step} on your own overview holds its place`, async ({
        browser,
      }) => {
        await setupAt('nina', step);
        const held = await setupHints(browser, 'nina', viewport);
        // the card the page drew, and so the ghost's words, are this step's
        expect(held.hints['data-setup']).toBe(step);
        const names = setupParityNames(step, viewport !== 'phone');
        const measured = await measureNoScriptParity(browser, {
          ...held,
          names,
          path: '/u/nina',
          viewer: 'nina',
          viewport,
        });
        console.log(parityTable(measured, `/u/nina setup ${step} ${viewport}`));
        expectParity(belowTheSidebar(measured, viewport), {
          ignoreShift: true,
          names,
        });
      });
    }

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

// A member's first overview on a browser without the setup hint: the card
// wasn't held, so it pushed Up next and the blocks down once. Her other
// hints come from an earlier visit; only the setup hint is missing.
test.describe('the owner’s overview without the setup hint', () => {
  test.use({ viewport: VIEWPORTS.desktop });

  test('nothing moves; the next visit holds the card', async ({
    context,
    page,
  }) => {
    await signInAs(context, 'nina');
    const setupStep = async () =>
      (await storedHint(page, SETUP_HINT_KEY))?.n ?? null;
    await page.goto('/u/nina');
    await expect.poll(setupStep).toBe('services');
    await page.evaluate((key) => localStorage.removeItem(key), SETUP_HINT_KEY);

    // the card's read held until the rest is in: its arrival measured alone
    await stubFault('nina', { held: true, mode: 'slow', path: '/me/setup' });
    await page.addInitScript(SHIFT_OBSERVER);
    await page.goto('/u/nina', { waitUntil: 'commit' });
    // its last block in: before the page has come, there is no ghost either
    await expect(page.locator('[data-slot="profile-tail"]')).toBeVisible();
    await expect(
      page.locator('[data-placeholder]:visible:not([data-placeholder=setup])'),
    ).toHaveCount(0);
    await forgetShifts(page);
    await releaseHeld('nina');
    await expect.poll(setupStep).toBe('services');
    await expect(page.locator('[data-slot="setup"]')).toBeHidden();
    const { cls, shifts } = await readShifts(page);
    expect(shifts).toEqual([]);
    expect(cls).toBe(0);

    await page.goto('/u/nina');
    await expect(page.locator('[data-slot="setup"]')).toBeVisible();
  });
});
