import { SLOT_HINT_KEY } from '../src/lib/viewer/htmlHints';
import { storedHint } from './helpers/hints';
import { watchRequests } from './helpers/network';
import { routeStubImages } from './helpers/png';
import {
  releaseHeld,
  setLibraryHint,
  signInAs,
  stubApiAs,
  stubFault,
} from './helpers/session';
import { expect, type Page, test } from './helpers/test';

/**
 * Continue watching always ends in one state: its content; nothing,
 * when the viewer truly has nothing in progress; or the failed row in the
 * space its placeholder held, with Try again. Never a held space that
 * closes on a failure, never a skeleton that waits forever. `kit` is
 * partway through The Bear (stub viewer), a member on this browser. The
 * nothing-in-progress case is `placeholders-home.spec.ts`'s.
 */

const OVERVIEW = '/me/overview';
/**
 * Continue watching's read alone: This week reads `/me/overview` too, and a
 * `times: 1` rule on the path would go to whichever read comes first
 */
const UP_NEXT = { includes: OVERVIEW, query: { view: 'up-next' } } as const;

/** A full server render of Home under load (a refresh, a reload) */
const PAGE_LOAD = 15_000;

const placeholder = (page: Page) =>
  page.locator('[data-placeholder="continue"]');
const row = (page: Page) => page.locator('[data-slot="continue"]');
const topPicks = (page: Page) =>
  page.getByRole('heading', { name: /^Top Picks/ });
const failed = (page: Page) =>
  page.getByRole('alert').filter({ hasText: 'Continue watching didn’t load.' });
/**
 * Top Picks' title: where the page below the row starts, once the stream has
 * swapped the loaded row in. Its skeleton draws the same title (one heading
 * either way, as the loaded row waits in a hidden segment), and the swap
 * detaches it mid-measure: wait for the skeleton to be gone first.
 */
const below = async (page: Page) => {
  await expect(page.locator('[data-placeholder="top-picks"]')).toHaveCount(0);
  const title = topPicks(page);
  await expect(title).toHaveCount(1);
  return (await title.boundingBox())?.y ?? Number.NaN;
};

/**
 * A first sync of Netflix (Home's strip, `SyncStrip`): under way since a
 * minute ago, or done just now: Home says so for the rest of that day, and
 * "an hour ago" is yesterday until 01:00. Its card's status
 * answers the same run, with the series it found (the strip's posters), so
 * the page's poll sees nothing new and never refreshes mid-test.
 */
const stubFirstSync = async (viewer: 'kit', kind: 'done' | 'running') => {
  const now = Date.now();
  const sync = {
    error: null,
    films: 0,
    finishedAt: kind === 'done' ? now : null,
    notThisShow: 0,
    requestedAt: now - 60_000,
    series: kind === 'done' ? 3 : 2,
    since: now - 90 * 86_400_000,
    skipped: 0,
    stalled: false,
    state: kind === 'done' ? 'ok' : 'running',
    unresolved: 0,
    unresolvedOverflow: 0,
    written: kind === 'done' ? 12 : 9,
  };
  await stubFault(viewer, {
    body: {
      connections: [
        {
          lastSyncedAt: null,
          profileName: 'Robin',
          service: 'netflix',
          status: 'ok',
          sync: { ...sync, nightly: false },
          unresolvedCount: 0,
        },
      ],
    },
    mode: 'answer',
    path: '/me/connections',
  });
  await stubFault(viewer, {
    body: {
      connected: true,
      lastSyncedAt: sync.finishedAt,
      latest: null,
      profileName: 'Robin',
      recent: [
        {
          episodeNumber: 4,
          seasonNumber: 1,
          seriesId: 136315,
          title: 'The Bear',
          watchedAt: now - 86_400_000,
        },
      ],
      resumeFrom: null,
      status: 'ok',
      sync,
      total: null,
      unresolvedCount: 0,
      week: [],
    },
    mode: 'answer',
    path: '/me/connections/netflix',
  });
};

const strip = (page: Page) => row(page).locator('[data-slot="sync-strip"]');
const tile = (page: Page) => row(page).locator('[data-slot="up-next-card"]');

test.describe('at 1440', () => {
  test.use({ viewport: { height: 900, width: 1440 } });

  test.beforeEach(async ({ context }) => {
    await signInAs(context, 'kit');
    await setLibraryHint(context, 'kit', [136315]);
  });

  // a failed profile read closed the held space, and the failed row was
  // shorter than its placeholder
  test('a late answer: the pulsing placeholder, then the row; a failure keeps the space and heals on the next visit', async ({
    page,
  }) => {
    // held until the placeholder is measured: a fixed delay ran out first
    // under load, and the row's height was measured as the held space
    await stubFault('kit', { ...UP_NEXT, held: true, mode: 'slow', times: 1 });
    // not the load event: it comes after the stream, with the row
    await page.goto('/', { waitUntil: 'commit' });
    await expect(placeholder(page)).toBeVisible();
    await expect(placeholder(page).locator('.animate-ghost')).toHaveCount(1);
    const held = await below(page);
    await expect(placeholder(page)).toBeVisible();
    await releaseHeld('kit');
    // (the loaded row's height follows kit's lane; placeholders-home.spec.ts
    // checks the placeholder against a typical row)
    await expect(row(page)).toBeVisible();

    await stubFault('kit', { ...UP_NEXT, mode: '500', times: 1 });
    await page.reload();
    await expect(failed(page)).toBeVisible();
    await expect(row(page)).toHaveCount(0);
    // the failed row takes the placeholder's space: nothing below moves
    expect(await below(page)).toBe(held);

    // no cache keeps the failure: the next visit reads again
    await page.reload();
    await expect(row(page)).toBeVisible();
  });

  test('Try again brings the row back after a failure', async ({ page }) => {
    await stubFault('kit', { ...UP_NEXT, mode: '500', times: 1 });
    const fetches = watchRequests(page);
    await page.goto('/');
    await expect(failed(page)).toBeVisible();
    // Try again refreshes the whole page in one transition: the row comes
    // back once every hole of the page has re-rendered on the server, a
    // page load's work. Right after hydration the page prefetches its links
    // (a dozen RSC renders) and the refresh would queue behind them: click
    // once they are done, and give the refresh a page load's time (on a
    // shared machine it ran up to 5s, the default for one assertion)
    await fetches.settled();
    await failed(page).getByRole('button', { name: 'Try again' }).click();
    await expect(row(page)).toBeVisible({ timeout: PAGE_LOAD });
    await expect(failed(page)).toHaveCount(0);
  });

  // it closed the held space, as if signed out
  test('the profile read failing is a failed row, not a signed-out page', async ({
    page,
  }) => {
    await stubFault('kit', { mode: '500', path: '/me' });
    await page.goto('/');
    await expect(failed(page)).toBeVisible();
    await expect(placeholder(page)).toHaveCount(0);
  });

  test('sync note links a stopped service to Connected apps', async ({
    page,
  }) => {
    const now = Date.now();
    await stubFault('kit', {
      body: {
        connections: [
          {
            lastSyncedAt: now - 86_400_000,
            profileName: null,
            service: 'bbc',
            status: 'ok',
            sync: {
              error: 'failed',
              films: 0,
              finishedAt: now - 3_600_000,
              nightly: true,
              notThisShow: 0,
              requestedAt: now - 3_601_000,
              skipped: 0,
              stalled: false,
              state: 'failed',
              unresolved: 0,
              unresolvedOverflow: 0,
              written: 0,
            },
            unresolvedCount: 0,
          },
        ],
      },
      mode: 'answer',
      path: '/me/connections',
    });

    await page.goto('/');
    const note = row(page).locator('[data-slot="sync-note"]');
    await expect(note).toBeVisible();
    await expect(note).toContainText('BBC iPlayer sync stopped');
    await expect(note).toHaveAttribute(
      'href',
      '/settings/connected-apps?app=bbc',
    );
    await note.click();
    await expect(page).toHaveURL(/\/settings\/connected-apps\?app=bbc$/);
  });

  test('sync note summarises last night and the tile names a synced watch source', async ({
    page,
  }) => {
    const now = Date.now();
    const overviewResponse = await stubApiAs(
      'kit',
      '/me/overview?view=up-next',
    );
    expect(overviewResponse.ok).toBe(true);
    const overview = (await overviewResponse.json()) as {
      upNext: Array<Record<string, unknown>>;
    } & Record<string, unknown>;
    const [first, second, ...rest] = overview.upNext;
    expect(first).toBeTruthy();
    if (!first) throw new Error('expected upNext item');
    const { allOutOn: _, ...firstWithoutAllOut } = first;
    await stubFault('kit', {
      body: {
        ...overview,
        upNext: [
          {
            ...firstWithoutAllOut,
            lastWatchedAt: now - 86_400_000,
            lastWatchedCode: 'S01E05',
            lastWatchedSource: 'netflix-sync',
          },
          ...(second
            ? [
                {
                  ...second,
                  lastWatchedAt: now - 86_400_000,
                  lastWatchedCode: 'S02E01',
                  lastWatchedSource: 'prime-sync',
                },
              ]
            : []),
          ...rest,
        ],
      },
      includes: '/me/overview',
      mode: 'answer',
    });
    await stubFault('kit', {
      body: {
        connections: [
          {
            lastSyncedAt: now - 3_600_000,
            profileName: null,
            service: 'netflix',
            status: 'ok',
            sync: {
              error: null,
              films: 0,
              finishedAt: now - 3_600_000,
              nightly: true,
              notThisShow: 0,
              requestedAt: now - 3_601_000,
              skipped: 0,
              stalled: false,
              state: 'ok',
              unresolved: 1,
              unresolvedOverflow: 0,
              written: 6,
            },
            unresolvedCount: 1,
          },
          {
            lastSyncedAt: now - 3_600_000,
            profileName: null,
            service: 'prime',
            status: 'ok',
            sync: {
              error: null,
              films: 0,
              finishedAt: now - 3_600_000,
              nightly: true,
              notThisShow: 0,
              requestedAt: now - 3_601_000,
              skipped: 0,
              stalled: false,
              state: 'ok',
              unresolved: 0,
              unresolvedOverflow: 0,
              written: 2,
            },
            unresolvedCount: 0,
          },
        ],
      },
      mode: 'answer',
      path: '/me/connections',
    });

    await page.goto('/');
    const continueRow = row(page);
    const note = continueRow.locator('[data-slot="sync-note"]');
    await expect(note).toBeVisible();
    await expect(note).toContainText('8 episodes');
    await expect(note).toContainText('Netflix and Prime Video');
    await expect(note).toContainText('1 to review');
    await expect(note).toHaveAttribute(
      'href',
      '/settings/connected-apps?app=netflix',
    );
    // the card's pill names the episode; a row's line leaves it to the badge
    await expect(continueRow).toContainText('S01E05 · Netflix, last night');
    if (second) {
      await expect(continueRow).toContainText('Prime Video, last night');
      await expect(continueRow).not.toContainText('S02E01 · Prime Video');
    }
  });

  test('sync note skeleton shows before paint only once a visit has a sync note', async ({
    page,
  }) => {
    const syncGhost = placeholder(page).locator(
      '[data-placeholder="sync-note"]',
    );

    await stubFault('kit', { ...UP_NEXT, held: true, mode: 'slow', times: 1 });
    await page.goto('/', { waitUntil: 'commit' });
    await expect(placeholder(page)).toBeVisible();
    await expect(syncGhost).toBeHidden();
    await releaseHeld('kit');
    await expect(row(page)).toBeVisible();

    const now = Date.now();
    await stubFault('kit', {
      body: {
        connections: [
          {
            lastSyncedAt: now - 86_400_000,
            profileName: null,
            service: 'bbc',
            status: 'ok',
            sync: {
              error: 'failed',
              films: 0,
              finishedAt: now - 3_600_000,
              nightly: true,
              notThisShow: 0,
              requestedAt: now - 3_601_000,
              skipped: 0,
              stalled: false,
              state: 'failed',
              unresolved: 0,
              unresolvedOverflow: 0,
              written: 0,
            },
            unresolvedCount: 0,
          },
        ],
      },
      mode: 'answer',
      path: '/me/connections',
    });

    await page.reload();
    await expect(row(page).locator('[data-slot="sync-note"]')).toBeVisible();
    await expect
      .poll(() => storedHint(page, SLOT_HINT_KEY))
      .toMatchObject({ y: 1 });

    // after the release nothing is held again: a delay this time
    await stubFault('kit', {
      ...UP_NEXT,
      delayMs: 2500,
      mode: 'slow',
      times: 1,
    });
    await page.reload({ waitUntil: 'commit' });
    await expect(placeholder(page)).toBeVisible();
    await expect(syncGhost).toBeVisible();
    await expect(row(page).locator('[data-slot="sync-note"]')).toBeVisible();
  });
  test('a first sync’s strip heads the side column, leads to its pass, and holds its place on the next visit', async ({
    page,
  }) => {
    await stubFirstSync('kit', 'running');
    // the rig's artwork never loads: its poster would fall back to the box
    await routeStubImages(page.context());
    await page.goto('/');
    await expect(strip(page)).toContainText(
      'Netflix is bringing in your history',
    );
    // the series it found so far
    await expect(strip(page).locator('img')).toHaveCount(1);
    await expect(strip(page)).toContainText('9 episodes so far');
    await expect(strip(page)).toHaveAttribute(
      'href',
      '/settings/connected-apps?app=netflix',
    );
    // beside the tile, level with its top: measured once the row is shown.
    // A streamed row sits hidden until React swaps it for the placeholder,
    // and the text checks above pass on it there; boundingBox doesn't wait
    await expect(tile(page)).toBeVisible();
    await expect(strip(page)).toBeVisible();
    const [stripBox, tileBox] = await Promise.all([
      strip(page).boundingBox(),
      tile(page).boundingBox(),
    ]);
    if (!stripBox || !tileBox) throw new Error('expected the strip and tile');
    expect(stripBox.x).toBeGreaterThan(tileBox.x + tileBox.width);
    expect(Math.abs(stripBox.y - tileBox.y)).toBeLessThan(2);
    expect(stripBox.height).toBe(116);
    await expect
      .poll(() => storedHint(page, SLOT_HINT_KEY))
      .toMatchObject({ p: 1 });

    // the next visit's placeholder holds the strip's place
    await stubFault('kit', {
      ...UP_NEXT,
      delayMs: 2500,
      mode: 'slow',
      times: 1,
    });
    await page.reload({ waitUntil: 'commit' });
    await expect(
      placeholder(page).locator('[data-placeholder="sync-strip"]'),
    ).toBeVisible();
    await expect(strip(page)).toBeVisible();
  });
  test('a first sync done today says so; without Continue watching the strip takes its place', async ({
    page,
  }) => {
    await stubFirstSync('kit', 'done');
    await page.goto('/');
    await expect(strip(page)).toContainText('first sync done');
    await expect(strip(page)).toContainText('12 episodes from 3 series');

    const overview = (await (
      await stubApiAs('kit', '/me/overview?view=up-next')
    ).json()) as Record<string, unknown>;
    // an empty Up next, on this load and (late) on the next
    const empty = { ...UP_NEXT, body: { ...overview, upNext: [] } } as const;
    await stubFault('kit', { ...empty, mode: 'answer', times: 1 });
    await page.reload();
    const alone = page.locator('[data-slot="sync-strip-alone"]');
    await expect(alone.locator('[data-slot="sync-strip"]')).toContainText(
      'first sync done',
    );
    await expect(row(page)).toHaveCount(0);
    await expect
      .poll(() => storedHint(page, SLOT_HINT_KEY))
      .toMatchObject({ p: 1, s: 'none' });
    // the next visit holds the strip alone, not the row
    await stubFault('kit', {
      ...empty,
      delayMs: 2500,
      mode: 'answer',
      times: 1,
    });
    await page.reload({ waitUntil: 'commit' });
    await expect(
      page.locator('[data-placeholder="sync-strip-alone"]'),
    ).toBeVisible();
    await expect(placeholder(page)).toBeHidden();
    await expect(alone).toBeVisible();

    // its × closes it for good: the next visit has the row without it
    const saved = page.waitForResponse(
      (response) => 'next-action' in response.request().headers(),
    );
    await alone.getByRole('button', { name: 'Close' }).click();
    await expect(page.locator('[data-slot="sync-strip"]')).toHaveCount(0);
    await saved;
    await page.reload();
    await expect(row(page)).toBeVisible();
    await expect(page.locator('[data-slot="sync-strip"]')).toHaveCount(0);
  });
});

test.describe('at 390', () => {
  test.use({ viewport: { height: 844, width: 390 } });

  test('a first sync’s strip sits under the title, above the tile', async ({
    context,
    page,
  }) => {
    await signInAs(context, 'kit');
    await setLibraryHint(context, 'kit', [136315]);
    await stubFirstSync('kit', 'running');
    await page.goto('/');
    await expect(strip(page)).toBeVisible();
    await expect(tile(page)).toBeVisible();
    const [stripBox, tileBox] = await Promise.all([
      strip(page).boundingBox(),
      tile(page).boundingBox(),
    ]);
    if (!stripBox || !tileBox) throw new Error('expected the strip and tile');
    expect(stripBox.y + stripBox.height).toBeLessThan(tileBox.y);
    expect(stripBox.width).toBe(tileBox.width);
    // the title wraps whole, in the height its placeholder holds
    expect(stripBox.height).toBe(116);
    const title = strip(page).getByText('is bringing in your history');
    expect(
      await title.evaluate((node) => node.scrollHeight - node.clientHeight),
    ).toBe(0);
  });

  test('hides the sync note link on mobile', async ({ context, page }) => {
    const now = Date.now();
    await signInAs(context, 'kit');
    await setLibraryHint(context, 'kit', [136315]);
    await stubFault('kit', {
      body: {
        connections: [
          {
            lastSyncedAt: now - 86_400_000,
            profileName: null,
            service: 'bbc',
            status: 'ok',
            sync: {
              error: 'failed',
              films: 0,
              finishedAt: now - 3_600_000,
              nightly: true,
              notThisShow: 0,
              requestedAt: now - 3_601_000,
              skipped: 0,
              stalled: false,
              state: 'failed',
              unresolved: 0,
              unresolvedOverflow: 0,
              written: 0,
            },
            unresolvedCount: 0,
          },
        ],
      },
      mode: 'answer',
      path: '/me/connections',
    });

    await page.goto('/');
    await expect(row(page)).toBeVisible();
    await expect(row(page).locator('[data-slot="sync-note"]')).toBeHidden();
  });
});

// The row waited forever on a read that never answered. Home's one hang
// check: `outage-pages.spec.ts` fails reads with a 500
test('a read that hangs past the timeout ends in the failed row', async ({
  context,
  page,
}) => {
  test.setTimeout(60_000);
  await signInAs(context, 'kit');
  await setLibraryHint(context, 'kit', [136315]);
  await stubFault('kit', { includes: OVERVIEW, mode: 'hang' });
  await page.goto('/', { waitUntil: 'commit' });
  await expect(placeholder(page)).toBeVisible();
  await expect(failed(page)).toBeVisible({ timeout: 20_000 });
});

/**
 * This week for you, under Continue watching: alex's airings of the next
 * seven days from the overview's Coming up (the stub's dates follow the
 * clock): The Rings of Power in 2 days, The Chosen and Dexter: Resurrection
 * in 6; The Gilded Age's finale in 20 days waits for the calendar
 */
test('This week for you: your airings of the week under Continue watching, with the Calendar link', async ({
  context,
  page,
}) => {
  await page.goto('/');
  await expect(topPicks(page)).toBeVisible();
  await expect(
    page.getByRole('region', { name: 'This week for you' }),
  ).toHaveCount(0);
  await expect(
    page.locator('[data-placeholder="this-week"]').filter({ visible: true }),
  ).toHaveCount(0);

  await signInAs(context, 'alex');
  await page.goto('/');
  const week = page.getByRole('region', { name: 'This week for you' });
  const tickets = week.getByRole('listitem');
  await expect(tickets).toHaveCount(3);
  await expect(tickets.first()).toContainText('The Rings of Power');
  // the countdown stub: 2 above DAYS
  await expect(tickets.first()).toContainText(/^2\s*Days/i);
  await expect(week).not.toContainText('The Gilded Age');
  await expect(week.getByRole('link', { name: 'Calendar' })).toHaveAttribute(
    'href',
    '/u/alex/calendar',
  );
  // right under Continue watching, which streams in on its own: read once
  // it has (read before, it wasn't in the order yet)
  const slotAfterContinue = () =>
    page.evaluate(() => {
      const order = [...document.querySelectorAll('[data-slot]')]
        .filter((element) => element.getClientRects().length > 0)
        .filter((element) => !element.parentElement?.closest('[data-slot]'))
        .map((element) => element.getAttribute('data-slot'));
      const at = order.indexOf('continue');
      return at === -1 ? null : order[at + 1];
    });
  await expect.poll(slotAfterContinue).toBe('this-week');
});
