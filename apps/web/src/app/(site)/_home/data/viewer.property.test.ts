import type { LibraryIds, Toy } from '@tvseri.es/schemas';
import fc from 'fast-check';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { SharedSources } from './rows';

/**
 * The viewer's reads, each answering after some milliseconds or never
 * (null): what the shared rows may wait for (home-13)
 */
type Reads = Readonly<{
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
const PICKS = {
  items: [{ reason: { kind: 'recommendation', label: '' }, series: show(7) }],
  source: { from: 'watched', id: 500, series: show(500), title: 'Show 500' },
};
/** A Connected by day, so the viewer's own paths are read */
const TOY = {
  kind: 'connected-by',
  paths: [path(1, 2, 3)],
} as unknown as Toy;

vi.mock('@/lib/marking/server/api', () => ({
  fetchLibraryIds: () => when(answers.library, LIBRARY),
}));
vi.mock('../toy/connected-by/data', () => ({
  // a cold Connected by search can take the read's whole timeout
  getOwnPaths: () => when(answers.ownPaths, [path(500, 4, 5)]),
}));
vi.mock('./home', () => ({
  homeSources: (): SharedSources => ({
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
  getIfYouLiked: () => when(likedDay?.ifYouLiked ?? null, PICKS),
  readAsViewer: <T>(read: (token: string) => Promise<T>) => read('token'),
  readBecauseYouWatched: () => when(likedDay?.becauseYouWatched ?? null, PICKS),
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
const SHARED_ROWS = [
  'spotlight',
  'topPicks',
  'pick',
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
          continueWatching: anAnswer,
          library: anAnswer,
          ownPaths: anAnswer,
          thisWeek: anAnswer,
        }),
        async (reads) => {
          answers = reads;
          // a day of its own: viewerRows is cached per token and day
          day++;
          const rows = await getViewerRows(`2026-11-${day}`);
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
   * Open bug (home-13, If you liked days): the toy slot is If you liked's
   * when it has picks, so it waits for that read, and through the claim
   * chain for Because you watched's. Pinned to its counterexample: If you
   * liked never answers, and the slot never draws. Fixed, the slot draws
   * within the plan's wait whichever personal read never answers (then make
   * this that property).
   */
  it('on an If you liked day the toy slot waits for good on an If you liked read that never answers (home-13)', async () => {
    const drawnWithin = async (
      day: string,
      reads: NonNullable<typeof likedDay>,
    ) => {
      answers = { continueWatching: 0, library: 0, ownPaths: 0, thisWeek: 0 };
      likedDay = reads;
      const rows = await getViewerRows(day);
      let drawn = false;
      rows?.toy.then(() => {
        drawn = true;
      });
      await vi.advanceTimersByTimeAsync(PLAN_WAIT_MS + 1);
      vi.clearAllTimers();
      return drawn;
    };
    // both reads answer: the slot draws (the setup works)
    expect(
      await drawnWithin('2026-12-1', { becauseYouWatched: 0, ifYouLiked: 0 }),
    ).toBe(true);
    // the bug: If you liked never answers, nor does the slot
    expect(
      await drawnWithin('2026-12-2', {
        becauseYouWatched: 0,
        ifYouLiked: null,
      }),
    ).toBe(false);
  });
});
