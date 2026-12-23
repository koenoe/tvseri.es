import type { LibraryIds } from '@tvseri.es/schemas';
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
  thisWeek: number | null;
}>;
let answers: Reads;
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

vi.mock('@/lib/geo', () => ({ resolveRegion: async () => 'GB' }));
vi.mock('@/lib/marking/server/api', () => ({
  fetchLibraryIds: () => when(answers.library, LIBRARY),
}));
vi.mock('@/lib/home/loaders', () => ({
  homeSources: (): SharedSources => ({
    bingeWall: Promise.resolve([]),
    countdown: Promise.resolve([]),
    newThisWeek: Promise.resolve([]),
    pick: Promise.resolve([]),
    premieres: Promise.resolve([]),
    spotlight: Promise.resolve([]),
    stills: Promise.resolve([]),
    topPicks: Promise.resolve([]),
    whatsOn: Promise.resolve([]),
  }),
}));
vi.mock('./personal', () => ({
  continueShowIds: () => when(answers.continueWatching, [9]),
  readAsViewer: <T>(_ctx: unknown, read: (token: string) => Promise<T>) =>
    read('token'),
  readBecauseYouWatched: () => never(),
  readBingeWalls: () => when(answers.bingeWall, []),
  readMoreGenre: () => never(),
  readThisWeek: () => when(answers.thisWeek, []),
}));
const { getViewerRows } = await import('./viewer');

const PLAN_WAIT_MS = 3000;
const VIEWER = { accessToken: 'token', id: 'user-1', user: async () => null };
const SHARED_ROWS = [
  'spotlight',
  'topPicks',
  'pick',
  'bingeWall',
  'newThisWeek',
  'premieres',
  'stills',
  'whatsOn',
] as const;

/** At once, within the wait, past it, or never */
const anAnswer = fc.option(fc.integer({ max: 10_000, min: 0 }), { nil: null });

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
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
});
