import type { ConnectionStatus } from '@tvseri.es/schemas';
import { expectHydrated, open } from './helpers';
import { watchRequests } from './helpers/network';
import {
  expectParity,
  expectSameBox,
  NONE,
  parityTable,
} from './helpers/parity';
import { measureNoScriptParity } from './helpers/placeholders';
import { prefetched } from './helpers/prefetched';
import { releaseHeld, signInAs, stubFault } from './helpers/session';
import { expect, type Locator, test } from './helpers/test';
import { NOT_CONNECTED } from './stub-api/fixtures/settings/connectionStatus';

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
  // rae has none: the empty row is as tall as the skeleton's one passkey
  ['/settings/passkeys', 'rae', ['passkeys']],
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

/** A Netflix link that synced an hour ago (its row: a line and ↗) */
const linked = (): ConnectionStatus => {
  const finishedAt = Date.now() - 3_600_000;
  return {
    ...NOT_CONNECTED,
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
  expect(rect, 'the row’s name has no box').not.toBeNull();
  return rect ?? NONE;
};

/**
 * A row that can sync, while its status streams and once it is in, linked
 * or not: its name holds its place and its action's ghost is at least as
 * wide as what arrives, so nothing moves. At 390, where the name takes its
 * two-line box and the action has the least room.
 */
for (const width of [390]) {
  for (const world of ['not linked', 'linked'] as const) {
    test(`a Netflix row ${world} streams its status in at ${width}px without a shift`, async ({
      context,
      page,
    }) => {
      await page.setViewportSize({ height: 900, width });
      await signInAs(context, 'alex');
      const row = page.getByRole('listitem', { name: /^Netflix, 1 of/ });
      const name = row.locator('b');
      // The hold has to end inside the web's 10 s fetch timeout
      // (FETCH_TIMEOUT), or the row gets no status at all. A hard load put
      // the browser booting the app inside it, which a loaded machine
      // stretched past 15 s. So the app boots first, and only a client
      // navigation's render is held: the page booted, its link prefetches
      // answered (each is another server render the held one would wait
      // behind), and the section's shell prefetched.
      const fetches = watchRequests(page);
      const servicesShell = prefetched(
        page,
        (path) => path === '/settings/streaming-services',
      );
      await open(page, '/settings');
      const services = page
        .getByRole('navigation', { name: 'Settings' })
        .getByRole('link', { name: /Streaming services/ });
      await expectHydrated(services);
      await servicesShell;
      await fetches.settled();
      // its status is held back until the ghosts have been read
      await stubFault('alex', {
        body: world === 'linked' ? linked() : NOT_CONNECTED,
        held: true,
        mode: 'answer',
        path: '/me/connections/netflix',
      });
      await services.click();
      await expect(name).toBeVisible();
      // the ghost's reads go out together: each round trip lengthens the hold
      const [, , ghostName, ghostColumn] = await Promise.all([
        // still the ghosts: no Connect to sync, ↗ or × yet
        expect(row.getByRole('link')).toHaveCount(0),
        expect(row.getByRole('button', { name: /^Remove/ })).toHaveCount(0),
        box(name),
        // the name's column ends where the row's action starts
        name.evaluate(
          (element) => element.parentElement?.getBoundingClientRect().width,
        ),
      ]);
      await releaseHeld('alex');
      await expect(
        world === 'linked'
          ? row.getByRole('link', { name: /^Manage Netflix/ })
          : row.getByRole('link', { name: 'Connect to sync for Netflix' }),
      ).toBeVisible();
      // where it starts: the name's element widens with its column (below)
      expectSameBox('the row’s name', ghostName, await box(name), {
        positionOnly: true,
      });
      const column = await name.evaluate(
        (element) => element.parentElement?.getBoundingClientRect().width,
      );
      expect(column ?? 0).toBeGreaterThanOrEqual(ghostColumn ?? 0);
    });
  }
}
