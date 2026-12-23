import type { LibraryIds, Toy } from '@tvseri.es/schemas';
import fc from 'fast-check';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { SharedSources } from '@/lib/home/rows';

/**
 * The viewer's reads, each answering after some milliseconds or never
 * (null): what the shared rows may wait for (home-13)
 */
type Reads = Readonly<{
  bingeWall: number | null;
  continueWatching: number | null;
  library: number | null;
  ownPaths: number | null;
  thisWeek: number | null;
}>;
let answers: Reads;
/**
 * An If you liked day: its read and Because you watched's (above it in the
 * claim chain), each answering after some milliseconds or never
 */
let likedDay: Readonly<{
  becauseYouWatched: number | null;
  ifYouLiked: number | null;
}> | null = null;
const never = <T>() => new Promise<T>(() => {});
const when = <T>(after: number | null, value: T): Promise<T> =>
  after === null
    ? never()
    : new Promise((resolve) => setTimeout(() => resolve(value), after));

const LIBRARY: LibraryIds = {
  favorites: [],
  inProgress: [],
  watched: [500],
  watchlist: [],
};

const show = (id: number) => ({ id, posterImage: 'p', title: `Show ${id}` });
const path = (start: number, via: number, end: number) => ({
  nodes: [start, via, end].flatMap((id, index) => [
    ...(index > 0 ? [{ person: { id: 1 }, type: 'person' }] : []),
    { series: show(id), type: 'show' },
  ]),
  steps: 2,
});
const picks = (id: number, source: number) => ({
  items: [{ reason: { kind: 'recommendation', label: '' }, series: show(id) }],
  source: {
    from: 'watched',
    id: source,
    series: show(source),
    title: `Show ${source}`,
  },
});
const PICKS = picks(7, 500);
/** If you liked's own picks, so it holds the slot when it answers in time */
const LIKED = picks(8, 501);
/** A Connected by day, so the viewer's own paths are read */
const TOY = {
  kind: 'connected-by',
  paths: [path(1, 2, 3)],
} as unknown as Toy;

vi.mock('@/lib/geo', () => ({ resolveRegion: async () => 'GB' }));
vi.mock('@/lib/marking/server/api', () => ({
  fetchLibraryIds: () => when(answers.library, LIBRARY),
}));
vi.mock('@/lib/home/connectedByData', () => ({
  // a cold Connected by search can take the read's whole timeout
  getOwnPaths: () => when(answers.ownPaths, [path(500, 4, 5)]),
}));
vi.mock('@/lib/home/loaders', () => ({
  homeSources: (): SharedSources => ({
    bingeWall: Promise.resolve([]),
    feature: Promise.resolve(null),
    hiddenGems: Promise.resolve([]),
    newThisWeek: Promise.resolve([]),
    pick: Promise.resolve([]),
    premieres: Promise.resolve([]),
    spotlight: Promise.resolve([]),
    topPicks: Promise.resolve([]),
    toy: Promise.resolve(TOY),
  }),
}));
vi.mock('./personal', () => ({
  continueShowIds: () => when(answers.continueWatching, [9]),
  getIfYouLiked: () => when(likedDay?.ifYouLiked ?? null, LIKED),
  readAsViewer: <T>(_ctx: unknown, read: (token: string) => Promise<T>) =>
    read('token'),
  readBecauseYouWatched: () => when(likedDay?.becauseYouWatched ?? null, PICKS),
  readBingeWalls: () => when(answers.bingeWall, []),
  readMoreGenre: () => never(),
  readThisWeek: () => when(answers.thisWeek, []),
}));
vi.mock('@tvseri.es/utils', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@tvseri.es/utils')>()),
  // the toy's own day: If you liked X holding the slot is its own read
  isIfYouLikedDay: () => likedDay !== null,
}));

const { getViewerRows } = await import('./viewer');

const PLAN_WAIT_MS = 3000;
const VIEWER = { accessToken: 'token', id: 'user-1', user: async () => null };
const SHARED_ROWS = [
  'spotlight',
  'topPicks',
  'pick',
  'bingeWall',
  'hiddenGems',
  'feature',
  'newThisWeek',
  'premieres',
  'toy',
] as const;

/** At once, within the wait, past it, or never */
const anAnswer = fc.option(fc.integer({ max: 10_000, min: 0 }), { nil: null });

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
  likedDay = null;
});

describe('getViewerRows (properties)', () => {
  it('every shared row draws within the plan’s wait, whichever viewer reads never answer (home-13)', async () => {
    let day = 0;
    await fc.assert(
      fc.asyncProperty(
        fc.record({
          bingeWall: anAnswer,
          continueWatching: anAnswer,
          library: anAnswer,
          ownPaths: anAnswer,
          thisWeek: anAnswer,
        }),
        async (reads) => {
          answers = reads;
          // a day of its own: viewerRows is cached per token and day
          day++;
          const rows = await getViewerRows(VIEWER, `2026-11-${day}`);
          const done = new Set<string>();
          for (const key of SHARED_ROWS) {
            rows?.[key].then(() => done.add(key));
          }
          await vi.advanceTimersByTimeAsync(PLAN_WAIT_MS + 1);
          expect([...done].sort()).toEqual([...SHARED_ROWS].sort());
          vi.clearAllTimers();
        },
      ),
      { numRuns: 100, seed: 20261130 },
    );
  });

  /**
   * home-13 on If you liked days: the toy slot is If you liked's when it has
   * picks, and those wait for its read and, through the claim chain, for
   * Because you watched's. Past the plan's wait the slot draws the toy.
   */
  it('on an If you liked day the toy slot draws within the plan’s wait, whichever personal read never answers (home-13)', async () => {
    let day = 0;
    await fc.assert(
      fc.asyncProperty(
        fc.record({ becauseYouWatched: anAnswer, ifYouLiked: anAnswer }),
        fc.record({
          continueWatching: anAnswer,
          library: anAnswer,
          ownPaths: anAnswer,
          thisWeek: anAnswer,
        }),
        anAnswer,
        async (reads, shared, bingeWall) => {
          // What to binge gives up on its own read before If you liked does
          answers = { ...shared, bingeWall };
          likedDay = reads;
          day++;
          const rows = await getViewerRows(VIEWER, `2026-12-${day}`);
          let drawn: string | null = null;
          rows?.toy.then((slot) => {
            drawn = slot && 'kind' in slot ? slot.kind : 'nothing';
          });
          await vi.advanceTimersByTimeAsync(PLAN_WAIT_MS + 1);
          // with the rows above in time, both answering in time: If you
          // liked; either one late: the toy
          const inTime = (after: number | null) =>
            after !== null && after < PLAN_WAIT_MS;
          const late = (after: number | null) =>
            after === null || after > PLAN_WAIT_MS;
          const aboveInTime = Object.values(shared).every(inTime);
          if (!aboveInTime) {
            expect(drawn).not.toBeNull();
          } else if (
            inTime(reads.ifYouLiked) &&
            inTime(reads.becauseYouWatched)
          ) {
            expect(drawn).toBe('if-you-liked');
          } else if (late(reads.ifYouLiked) || late(reads.becauseYouWatched)) {
            expect(drawn).toBe('toy');
          } else {
            expect(drawn).not.toBeNull();
          }
          vi.clearAllTimers();
        },
      ),
      { numRuns: 100, seed: 20261130 },
    );
  });
});
