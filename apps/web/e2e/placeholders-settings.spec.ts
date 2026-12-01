import { expect, type Locator, test } from '@playwright/test';
import { expectParity, parityTable } from './helpers/parity';
import { measureNoScriptParity } from './helpers/placeholders';
import { signInAs, stubFault } from './helpers/session';

// Shell mechanism: JavaScript off (`helpers/placeholders.ts`): the fallback depends on viewer hints a pre-paint script sets, so it is read raw.

/**
 * Placeholder parity for every Settings section (see helpers/placeholders.ts).
 * The Plex card is checked as not connected, the state its placeholder
 * reserves (a connected card is taller and only grows that section); the
 * service cards start closed, so their placeholders are the header alone,
 * one unnamed per service while their order loads.
 */

/**
 * Every section at 1440; Your data also where its Export line wraps around
 * its streamed episode count (785 and 1085: the count's skeleton once
 * wrapped differently from the count, and the card grew a line).
 */
const SIZES = [
  { height: 900, sections: 'all', width: 1440 },
  { height: 900, sections: 'data', width: 785 },
  { height: 900, sections: 'data', width: 1085 },
] as const;

const SECTIONS = [
  ['/settings/profile', 'alex', ['settings-profile']],
  ['/settings/streaming-services', 'alex', ['services']],
  [
    '/settings/connected-apps',
    'nina',
    // the streaming services are one hole (their order is the statuses'),
    // each card a hole of its own inside it
    ['plex', 'services'],
  ],
  ['/settings/import', 'alex', ['import']],
  ['/settings/data', 'alex', ['data-stats', 'data-delete']],
] as const;

for (const viewport of SIZES) {
  test.describe(`settings placeholders at ${viewport.width}px`, () => {
    for (const [path, viewer, names] of SECTIONS) {
      if (viewport.sections === 'data' && path !== '/settings/data') continue;
      test(path, async ({ browser }) => {
        const measured = await measureNoScriptParity(browser, {
          names,
          path,
          viewer,
          viewport: { height: viewport.height, width: viewport.width },
        });
        console.log(parityTable(measured, `${path} at ${viewport.width}px`));
        expectParity(measured, { maxShift: 0.02 });
      });
    }
  });
}

const NETFLIX = '/me/connections/netflix';

/** Never linked, as the stub answers (its row: Connect to sync and ×) */
const NOT_LINKED = {
  connected: false,
  lastSyncedAt: null,
  latest: null,
  profileName: null,
  recent: [],
  resumeFrom: null,
  status: null,
  sync: null,
  total: null,
  unresolvedCount: 0,
  week: [],
};

/** A Netflix link that synced an hour ago (its row: a line and ↗) */
const linked = () => {
  const finishedAt = Date.now() - 3_600_000;
  return {
    ...NOT_LINKED,
    connected: true,
    lastSyncedAt: finishedAt,
    profileName: 'Sam',
    status: 'ok',
    sync: {
      error: null,
      films: 0,
      finishedAt,
      notThisShow: 0,
      requestedAt: finishedAt - 100_000,
      skipped: 0,
      stalled: false,
      state: 'ok',
      unresolved: 0,
      unresolvedOverflow: 0,
      written: 3,
    },
    total: 120,
  };
};

const box = async (locator: Locator) => {
  const rect = await locator.boundingBox();
  return rect && { x: Math.round(rect.x), y: Math.round(rect.y) };
};

/**
 * A row that can sync, while its status streams and once it is in, linked
 * or not: its name holds its place and its action's ghost is at least as
 * wide as what arrives, so nothing moves.
 */
for (const width of [1440, 390]) {
  for (const world of ['not linked', 'linked'] as const) {
    test(`a Netflix row ${world} streams its status in at ${width}px without a shift`, async ({
      context,
      page,
    }) => {
      await page.setViewportSize({ height: 900, width });
      await signInAs(context, 'alex');
      // its status comes 4s late: linked, or the stub's own never-linked
      await stubFault(
        'alex',
        world === 'linked'
          ? { body: linked(), delayMs: 4000, mode: 'answer', path: NETFLIX }
          : { delayMs: 4000, mode: 'slow', path: NETFLIX },
      );
      // not waiting for the load: the statuses stream in before it
      await page.goto('/settings/streaming-services', { waitUntil: 'commit' });
      const row = page.getByRole('listitem', { name: /^Netflix, 1 of/ });
      const name = row.locator('b');
      await expect(name).toBeVisible();
      // still the ghosts: no Connect to sync, ↗ or × yet
      await expect(row.getByRole('link')).toHaveCount(0);
      await expect(row.getByRole('button', { name: /^Remove/ })).toHaveCount(0);
      // the name's column ends where the row's action starts
      const ghostName = await box(name);
      const ghostColumn = await name.evaluate(
        (element) => element.parentElement?.getBoundingClientRect().width,
      );
      await expect(
        world === 'linked'
          ? row.getByRole('link', { name: /^Manage Netflix/ })
          : row.getByRole('link', { name: 'Connect to sync for Netflix' }),
      ).toBeVisible();
      expect(await box(name)).toEqual(ghostName);
      const column = await name.evaluate(
        (element) => element.parentElement?.getBoundingClientRect().width,
      );
      expect(column ?? 0).toBeGreaterThanOrEqual(ghostColumn ?? 0);
    });
  }
}
