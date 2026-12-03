import fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import { db } from '../../../test/db';
import {
  type CatalogueWindow,
  type ListPage,
  prepareCatalogue,
} from './catalogue';

/**
 * The listing as HBO Max answers it: 20 rows a page, and no row past the
 * 10,000th (`totalPages` stops at 500), so a window too large loses rows.
 */
type Video = Readonly<{
  at: number;
  id: string;
  show?: string;
  type: 'EPISODE' | 'MOVIE';
}>;

const ROWS = 20;
const MAX_PAGES = 500;

const DAY = 86_400_000;
const NOW = Date.parse('2026-11-30T12:00:00Z');

const lister = (videos: ReadonlyArray<Video>) => {
  const calls: Array<Readonly<{ page: number; window: CatalogueWindow }>> = [];
  const listPage: ListPage = async (window, page) => {
    calls.push({ page, window });
    const rows = videos
      .filter(
        ({ at, type }) =>
          type === window.type && at >= window.gte && at < window.lt,
      )
      .slice(0, MAX_PAGES * ROWS);
    return {
      ok: true,
      totalPages: Math.ceil(rows.length / ROWS),
      videos: rows
        .slice((page - 1) * ROWS, page * ROWS)
        .map(({ id, show }) => ({ id, ...(show && { show }) })),
    };
  };
  return { calls, listPage };
};

const videosOf = (
  count: number,
  from: number,
  spreadMs: number,
  type: Video['type'] = 'EPISODE',
  prefix = 'v',
): Video[] =>
  Array.from({ length: count }, (_, n) => ({
    at: from + Math.floor((n * spreadMs) / count),
    id: `${prefix}-${type}-${n}`,
    type,
  }));

const always = () => true;

type Prepared = Awaited<ReturnType<typeof prepareCatalogue>>;

/** The listed ids (none while the list isn't ready) */
const idsOf = (result: Prepared): string[] =>
  result.ok && 'videos' in result
    ? result.videos.map(({ entry }) => entry.id)
    : [];

/** Runs steps until the list is ready, each step allowed `steps` window reads */
const prepareFully = async (
  listPage: ListPage,
  options: Readonly<{ now?: number; budget?: number; market?: string }> = {},
) => {
  const { budget = Number.POSITIVE_INFINITY, market = 'emea-gb' } = options;
  for (let step = 0; step < 500; step++) {
    let left = budget;
    const result = await prepareCatalogue({
      builder: 'profile-a',
      hasTime: () => left-- > 0,
      kids: false,
      listPage,
      market,
      now: options.now ?? NOW,
    });
    if (!result.ok || 'videos' in result) {
      return { result, steps: step + 1 };
    }
  }
  throw new Error('never ready');
};

const cacheItems = () =>
  db
    .dump('Cache')
    .filter(({ pk }) => String(pk).startsWith('CACHE#hbomax:titles:'));

describe('prepareCatalogue', () => {
  it('lists every episode and film, then serves the stored list', async () => {
    const videos = [
      ...videosOf(450, Date.parse('2025-01-01'), 400 * DAY),
      ...videosOf(60, Date.parse('2024-01-01'), 600 * DAY, 'MOVIE'),
    ];
    const { listPage, calls } = lister(videos);
    const { result } = await prepareFully(listPage);
    expect([...idsOf(result)].sort()).toEqual(
      videos.map(({ id }) => id).sort(),
    );

    // A later member's step reads the stored list, nothing listed again
    const listed = calls.length;
    const again = await prepareCatalogue({
      builder: 'profile-b',
      hasTime: always,
      kids: false,
      listPage,
      market: 'emea-gb',
      now: NOW + DAY / 2,
    });
    expect(idsOf(again)).toHaveLength(510);
    expect(calls).toHaveLength(listed);
  });

  // A nightly sync asks about every episode of the shows a member watches
  it('keeps the show each episode belongs to', async () => {
    const videos: Video[] = [
      {
        at: Date.parse('2025-01-01'),
        id: 'ep-1',
        show: 'show-a',
        type: 'EPISODE',
      },
      {
        at: Date.parse('2025-01-02'),
        id: 'ep-2',
        show: 'show-b',
        type: 'EPISODE',
      },
      { at: Date.parse('2025-01-03'), id: 'film', type: 'MOVIE' },
    ];
    const { result } = await prepareFully(lister(videos).listPage);
    expect(
      result.ok &&
        'videos' in result &&
        [...result.videos.map(({ entry }) => entry)].sort((a, b) =>
          a.id < b.id ? -1 : 1,
        ),
    ).toEqual([
      { id: 'ep-1', show: 'show-a' },
      { id: 'ep-2', show: 'show-b' },
      { id: 'film' },
    ]);
  });

  it('asks a fresh step to read once it has listed: the sweep needs a whole step', async () => {
    const { listPage } = lister(videosOf(30, Date.parse('2025-06-01'), DAY));
    const first = await prepareCatalogue({
      builder: 'profile-a',
      hasTime: always,
      kids: false,
      listPage,
      market: 'emea-gb',
      now: NOW,
    });
    expect(first).toEqual({ ok: true, pending: true });
  });

  it('splits a window past 10,000 rows rather than lose rows', async () => {
    // 12,000 episodes in one month, as January 2026 nearly was
    const videos = videosOf(12_000, Date.parse('2026-01-01'), 30 * DAY);
    const { listPage } = lister(videos);
    const { result } = await prepareFully(listPage);
    expect(new Set(idsOf(result)).size).toBe(12_000);
    // No stored item near DynamoDB's 400 KB
    for (const item of cacheItems()) {
      expect(JSON.stringify(item).length).toBeLessThan(150_000);
    }
  });

  // A relaunch makes a whole library available at one instant: no date
  // split helps, so the window is read whole, a step at a time
  it('reads titles sharing one timestamp across steps', async () => {
    const launch = Date.parse('2025-10-25T23:00:00Z');
    const videos = videosOf(4000, launch, 0);
    const { listPage } = lister(videos);
    const { result, steps } = await prepareFully(listPage, { budget: 40 });
    expect(steps).toBeGreaterThan(5);
    expect(new Set(idsOf(result)).size).toBe(4000);
  });

  it('refuses to lose rows past 10,000 sharing one timestamp', async () => {
    const videos = videosOf(10_500, Date.parse('2025-10-25T23:00:00Z'), 0);
    const { result } = await prepareFully(lister(videos).listPage);
    expect(result).toEqual({ ok: false, reason: 'changed' });
  });

  it('resumes where the last step ran out of time', async () => {
    const videos = videosOf(6000, Date.parse('2025-01-01'), 300 * DAY);
    const { listPage, calls } = lister(videos);
    const { result, steps } = await prepareFully(listPage, { budget: 2 });
    expect(steps).toBeGreaterThan(3);
    expect(new Set(idsOf(result)).size).toBe(6000);
    // No page is read twice: each step goes on from the stored progress
    const reads = new Set(
      calls.map(
        ({ page, window }) =>
          `${window.type}:${window.gte}:${window.lt}:${page}`,
      ),
    );
    expect(reads.size).toBe(calls.length);
  });

  it('keeps its progress when the service refuses a page', async () => {
    const videos = videosOf(300, Date.parse('2025-01-01'), 300 * DAY);
    const { listPage } = lister(videos);
    let refuse = 4;
    const flaky: ListPage = async (window, page) =>
      refuse-- === 0
        ? { ok: false, reason: 'unavailable' }
        : listPage(window, page);
    const failed = await prepareCatalogue({
      builder: 'profile-a',
      hasTime: always,
      kids: false,
      listPage: flaky,
      market: 'emea-gb',
      now: NOW,
    });
    expect(failed).toEqual({ ok: false, reason: 'unavailable' });
    const { result } = await prepareFully(listPage);
    expect(idsOf(result)).toHaveLength(300);
  });

  it('refreshes only what came out since the last listing', async () => {
    const old = videosOf(200, Date.parse('2025-01-01'), 300 * DAY);
    const { listPage } = lister(old);
    await prepareFully(listPage);

    const added = videosOf(25, NOW + DAY / 4, DAY / 4, 'EPISODE', 'new');
    const later = lister([...old, ...added]);
    const { result } = await prepareFully(later.listPage, { now: NOW + DAY });
    expect(idsOf(result)).toHaveLength(225);
    // Only windows from the last listing on were asked
    for (const { window } of later.calls) {
      expect(window.gte).toBeGreaterThanOrEqual(NOW);
    }
  });

  it('lists everything again after a month', async () => {
    const videos = videosOf(50, Date.parse('2025-01-01'), 300 * DAY);
    await prepareFully(lister(videos).listPage);
    const again = lister(videos);
    await prepareFully(again.listPage, { now: NOW + 31 * DAY });
    expect(
      again.calls.some(({ window }) => window.gte < Date.parse('2025-01-01')),
    ).toBe(true);
  });

  it('lists again when a stored part has gone', async () => {
    const videos = videosOf(50, Date.parse('2025-01-01'), 300 * DAY);
    await prepareFully(lister(videos).listPage);
    const part = cacheItems().find(({ pk }) => String(pk).includes(':part:'));
    db.table('Cache').delete({ pk: part?.pk });
    const { result } = await prepareFully(lister(videos).listPage, {
      now: NOW + DAY / 2,
    });
    expect(idsOf(result)).toHaveLength(50);
  });

  // A market that lists nothing is a wrong host or a changed API, never an
  // empty catalogue: its markers would read as no history
  it('refuses an empty catalogue', async () => {
    const { result } = await prepareFully(lister([]).listPage);
    expect(result).toEqual({ ok: false, reason: 'changed' });
  });

  it('keeps markets apart', async () => {
    await prepareFully(lister(videosOf(10, NOW - DAY, DAY / 2)).listPage);
    const { result } = await prepareFully(
      lister(videosOf(7, NOW - DAY, DAY / 2, 'EPISODE', 'nl')).listPage,
      { market: 'emea-nl' },
    );
    expect(idsOf(result)).toHaveLength(7);
  });

  it('lists every id whatever the dates and step budgets (property)', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.array(
          fc.record({
            at: fc.integer({
              max: NOW - 1000,
              min: Date.parse('1990-01-01'),
            }),
            type: fc.constantFrom<Video['type']>('EPISODE', 'MOVIE'),
          }),
          { maxLength: 400, minLength: 1 },
        ),
        fc.integer({ max: 6, min: 1 }),
        fc.boolean(),
        async (raw, budget, clustered) => {
          db.reset();
          // Clustered: most share one launch timestamp, as a relaunch does
          const videos = raw.map(({ at, type }, n) => ({
            at:
              clustered && n % 3 > 0 ? Date.parse('2025-10-25T23:00:00Z') : at,
            id: `id-${n}`,
            type,
          }));
          const { result } = await prepareFully(lister(videos).listPage, {
            budget,
          });
          expect([...idsOf(result)].sort()).toEqual(
            videos.map(({ id }) => id).sort(),
          );
        },
      ),
      { numRuns: 40, seed: 20261130 },
    );
  });
});
