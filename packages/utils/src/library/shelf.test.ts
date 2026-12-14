import type { LibraryIds } from '@tvseri.es/schemas';
import { describe, expect, it } from 'vitest';

import {
  type LibraryEntry,
  shelfCounts,
  shelvesOf,
  toLibraryIds,
  watchingNow,
} from './entry';
import { LibraryQueryError, queryShelf, type ShelfQuery } from './shelf';

const entry = (
  id: number,
  title: string,
  dates: Partial<Omit<LibraryEntry, 'id' | 'title' | 'slug' | 'posterPath'>>,
): LibraryEntry => ({
  activeAt: null,
  favouriteAt: null,
  finishedAt: null,
  id,
  posterPath: null,
  slug: title.toLowerCase().replace(/\W+/g, '-'),
  snoozedAt: null,
  snoozedUntil: null,
  stoppedAt: null,
  title,
  upToDateAt: null,
  watchlistAt: null,
  ...dates,
});

const LIBRARY: ReadonlyArray<LibraryEntry> = [
  entry(1, 'The Bear', { activeAt: 500, favouriteAt: 40 }),
  entry(2, 'Andor', { favouriteAt: 30, finishedAt: 300 }),
  entry(3, 'The White Lotus', { activeAt: 700 }),
  entry(4, 'Severance', { activeAt: 600, stoppedAt: 650 }),
  entry(5, '11.22.63', { finishedAt: 200 }),
  entry(6, 'A Man on the Inside', { watchlistAt: 100 }),
  entry(7, 'Black Doves', { watchlistAt: 120 }),
  entry(8, 'Élite', { watchlistAt: 120 }),
  entry(9, '進撃の巨人', { finishedAt: 50 }),
];

const page = (query: Partial<ShelfQuery> & Pick<ShelfQuery, 'shelf'>) =>
  queryShelf(LIBRARY, {
    limit: 24,
    owner: true,
    sort: 'az',
    ...query,
  } as ShelfQuery);

const ids = (result: ReturnType<typeof queryShelf>) =>
  result.items.map((item) => item.id);

describe('shelves', () => {
  it('counts each shelf; stopped shows leave Watching; All counts a show once', () => {
    expect(shelfCounts(LIBRARY)).toEqual({
      all: 9,
      favourites: 2,
      finished: 3,
      stopped: 1,
      'up-to-date': 0,
      watching: 2,
      watchlist: 3,
    });
  });

  it('shows the Stopped shelf and flag to the owner and visitors alike', () => {
    expect(
      ids(page({ owner: false, shelf: 'stopped', sort: 'recent' })),
    ).toEqual([4]);
    expect(shelvesOf(LIBRARY[3]!)).toEqual({
      favourite: false,
      finished: false,
      snoozed: false,
      stopped: true,
      upToDate: false,
      watching: false,
      watchlist: false,
    });
  });

  it('keeps stopped shows on All and Stopped, recently stopped first', () => {
    // stopped after catching up: on Finished and Stopped both
    const caughtUp = entry(10, 'Pluribus', { finishedAt: 800, stoppedAt: 820 });
    const library = [...LIBRARY, caughtUp];
    const shelf = (sort: 'recent' | 'az') =>
      ids(
        queryShelf(library, { limit: 24, owner: true, shelf: 'stopped', sort }),
      );
    expect(shelf('recent')).toEqual([10, 4]);
    expect(shelf('az')).toEqual([10, 4]);
    expect(shelvesOf(caughtUp)).toMatchObject({
      finished: true,
      stopped: true,
    });
    expect(ids(page({ shelf: 'all', sort: 'active' }))).toContain(4);
  });
});

describe('Up to date, and a snoozed show on Watching', () => {
  const library = [
    entry(1, 'Severance', { activeAt: 100, snoozedAt: 900, snoozedUntil: 5 }),
    entry(2, 'The Bear', { activeAt: 300 }),
    entry(3, 'Andor', { upToDateAt: 400 }),
    entry(4, 'Slow Horses', { finishedAt: 200 }),
    // mid-migration: in both lists for a moment
    entry(5, 'Pluribus', { finishedAt: 500, upToDateAt: 500 }),
  ];

  it('counts Up to date on its own shelf; a snoozed show stays on Watching', () => {
    expect(shelfCounts(library)).toEqual({
      all: 5,
      favourites: 0,
      finished: 2,
      stopped: 0,
      'up-to-date': 2,
      watching: 2,
      watchlist: 0,
    });
    expect(shelvesOf(library[0]!)).toMatchObject({
      snoozed: true,
      watching: true,
    });
    expect(shelvesOf(library[2]!)).toMatchObject({
      finished: false,
      upToDate: true,
    });
  });

  it('keeps caught up one set of ids, Up to date a part of it, each id once', () => {
    expect(toLibraryIds(library)).toMatchObject({
      inProgress: [1, 2],
      upToDate: [3, 5],
      watched: [3, 4, 5],
    });
  });

  it('sorts Up to date by when caught up', () => {
    expect(ids(page({ shelf: 'up-to-date', sort: 'recent' }))).toEqual([]);
    expect(
      ids(
        queryShelf(library, {
          limit: 24,
          owner: true,
          shelf: 'up-to-date',
          sort: 'recent',
        }),
      ),
    ).toEqual([5, 3]);
  });
});

describe('sorts', () => {
  it('az ignores the article, puts # first, orders numbers naturally', () => {
    expect(ids(page({ shelf: 'all', sort: 'az' }))).toEqual([
      5, 9, 2, 1, 7, 8, 6, 4, 3,
    ]);
  });

  it('last watched, newest/oldest added (ties by id), recently finished', () => {
    expect(ids(page({ shelf: 'watching', sort: 'last' }))).toEqual([3, 1]);
    expect(ids(page({ shelf: 'watchlist', sort: 'newest' }))).toEqual([
      7, 8, 6,
    ]);
    expect(ids(page({ shelf: 'watchlist', sort: 'oldest' }))).toEqual([
      6, 7, 8,
    ]);
    expect(ids(page({ shelf: 'finished', sort: 'recent' }))).toEqual([2, 5, 9]);
    expect(ids(page({ shelf: 'favourites', sort: 'recent' }))).toEqual([1, 2]);
  });

  it('recently active uses the latest of every date', () => {
    expect(ids(page({ shelf: 'all', sort: 'active' }))).toEqual([
      3, 4, 1, 2, 5, 7, 8, 6, 9,
    ]);
  });

  it('most left: least watched first, shows without progress after by last watched', () => {
    const library = [
      entry(1, 'A', { activeAt: 100 }),
      entry(2, 'B', { activeAt: 300 }),
      entry(3, 'C', { activeAt: 200 }),
      entry(4, 'D', { activeAt: 400 }),
    ];
    const result = queryShelf(library, {
      limit: 24,
      owner: true,
      progress: new Map([
        [1, 0.9],
        [3, 0.1],
      ]),
      shelf: 'watching',
      sort: 'left',
    });
    expect(ids(result)).toEqual([3, 1, 4, 2]);
  });

  it('refuses a sort the shelf does not have', () => {
    expect(() => page({ shelf: 'finished', sort: 'left' })).toThrow(
      LibraryQueryError,
    );
  });
});

describe('Watching’s filters', () => {
  const library = [
    // waiting to binge: dated Dec 18, Jan 5, and not dated yet
    entry(1, 'Andor', { activeAt: 100 }),
    entry(2, 'Bear', { activeAt: 200 }),
    entry(3, 'Cobra Kai', { activeAt: 300 }),
    // snoozed: back Mar 5 and Feb 1
    entry(4, 'Dune', { activeAt: 400, snoozedAt: 450, snoozedUntil: 5000 }),
    entry(5, 'Euphoria', { activeAt: 500, snoozedAt: 550, snoozedUntil: 3000 }),
    entry(6, 'Fargo', { activeAt: 600 }),
    // stopped while waiting: off Watching, so off its filters too
    entry(7, 'Ghosts', { activeAt: 700, stoppedAt: 750 }),
  ];
  const waiting = new Map<number, string | null>([
    [1, '2027-01-05'],
    [2, null],
    [3, '2026-12-18'],
    [7, '2026-12-01'],
  ]);
  const watching = (query: Partial<ShelfQuery>) =>
    queryShelf(library, {
      limit: 24,
      owner: true,
      shelf: 'watching',
      sort: 'last',
      waiting,
      ...query,
    } as ShelfQuery);

  it('counts All, Waiting to binge and Snoozed over the whole shelf, before find', () => {
    expect(watching({ q: 'zzz' }).watchingFilters).toEqual({
      all: 6,
      snoozed: 2,
      waiting: 3,
    });
    expect(page({ shelf: 'finished' }).watchingFilters).toBeNull();
  });

  it('Waiting to binge: the binge day soonest first, undated last', () => {
    const result = watching({ filter: 'waiting', sort: 'binge' });
    expect(ids(result)).toEqual([3, 1, 2]);
    expect(result.total).toBe(3);
  });

  it('Snoozed: back soonest first', () => {
    expect(ids(watching({ filter: 'snoozed', sort: 'back' }))).toEqual([5, 4]);
  });

  it('keeps A–Z and find under a filter', () => {
    expect(ids(watching({ filter: 'waiting', sort: 'az' }))).toEqual([1, 2, 3]);
    expect(ids(watching({ filter: 'waiting', q: 'b', sort: 'binge' }))).toEqual(
      [2],
    );
  });

  it('pages a filter’s own order with its cursor, and refuses another’s', () => {
    const first = watching({ filter: 'waiting', limit: 2, sort: 'binge' });
    expect(ids(first)).toEqual([3, 1]);
    const next = watching({
      cursor: first.nextCursor!,
      filter: 'waiting',
      limit: 2,
      sort: 'binge',
    });
    expect(ids(next)).toEqual([2]);
    expect(() =>
      watching({ cursor: first.nextCursor!, filter: 'snoozed', sort: 'back' }),
    ).toThrow(LibraryQueryError);
  });

  it('refuses a filter’s sort without it, a shelf’s sort under it, and a filter off Watching', () => {
    expect(() => watching({ sort: 'binge' })).toThrow(LibraryQueryError);
    expect(() => watching({ filter: 'snoozed', sort: 'last' })).toThrow(
      LibraryQueryError,
    );
    expect(() =>
      page({ filter: 'snoozed', shelf: 'finished', sort: 'az' }),
    ).toThrow(LibraryQueryError);
  });
});

describe('find and letters', () => {
  it('finds by prefix with or without the article', () => {
    expect(ids(page({ q: 'white', shelf: 'all' }))).toEqual([3]);
    expect(ids(page({ q: 'the b', shelf: 'all' }))).toEqual([1]);
    expect(ids(page({ q: 'lotus', shelf: 'all' }))).toEqual([]);
    expect(page({ q: 'eli', shelf: 'all' }).total).toBe(1);
  });

  it('lists the initials present, # first', () => {
    expect(page({ shelf: 'all' }).letters).toEqual([
      '#',
      'a',
      'b',
      'e',
      'm',
      's',
      'w',
    ]);
    expect(page({ q: 'b', shelf: 'all' }).letters).toEqual(['b']);
  });

  it('starts at a letter and says how many sit above', () => {
    const result = page({ from: 'm', limit: 2, shelf: 'all' });
    expect(ids(result)).toEqual([6, 4]);
    expect(result.before).toBe(6);
    expect(result.prevCursor).not.toBeNull();
    // a letter with no show starts at the next one
    expect(ids(page({ from: 'c', limit: 1, shelf: 'all' }))).toEqual([8]);
    expect(page({ from: 'z', shelf: 'all' }).items).toEqual([]);
  });
});

describe('visitor filters', () => {
  const viewer: LibraryIds = {
    favorites: [],
    inProgress: [1],
    watched: [2],
    watchlist: [5],
  };

  it('counts New to you and You both over the shelf, before find', () => {
    const result = page({ owner: false, q: 'zzz', shelf: 'all', viewer });
    // new: not in any viewer list (5 is on the watchlist: neither)
    expect(result.filters).toEqual({ new: 6, shared: 2 });
    expect(result.total).toBe(0);
  });

  it('shares a show as the match does: a stop only one of them made is no agreement', () => {
    // Severance (4): the owner stopped it; the viewer watches it, then stops it too
    const watching: LibraryIds = { ...viewer, inProgress: [1, 4], stopped: [] };
    const stopping = { ...watching, stopped: [4] };
    const shared = (ids: LibraryIds) =>
      page({ owner: false, shelf: 'all', viewer: ids, with: 'shared' });
    expect(ids(shared(watching))).toEqual([2, 1]);
    expect(ids(shared(stopping))).toEqual([2, 1, 4]);
  });

  it('filters the shelf', () => {
    expect(
      ids(page({ owner: false, shelf: 'all', viewer, with: 'shared' })),
    ).toEqual([2, 1]);
    expect(
      ids(page({ owner: false, shelf: 'all', viewer, with: 'new' })),
    ).toEqual([9, 7, 8, 6, 4, 3]);
  });

  it('has no filters for the owner', () => {
    expect(page({ shelf: 'all', viewer, with: 'new' }).filters).toBeNull();
    expect(page({ shelf: 'all', viewer, with: 'new' }).total).toBe(9);
  });
});

describe('seek pagination', () => {
  const many = (count: number) =>
    Array.from({ length: count }, (_, index) =>
      entry(index + 1, `Show ${String(index + 1).padStart(3, '0')}`, {
        watchlistAt: 1000 + (index % 7),
      }),
    );

  const walk = (
    library: ReadonlyArray<LibraryEntry>,
    query: Omit<ShelfQuery, 'cursor'>,
    between?: (library: LibraryEntry[]) => void,
  ) => {
    const current = [...library];
    const seen: number[] = [];
    let cursor: string | undefined;
    for (let guard = 0; guard < 100; guard++) {
      const result = queryShelf(current, { ...query, cursor });
      seen.push(...ids(result));
      if (!result.nextCursor) {
        break;
      }
      cursor = result.nextCursor;
      between?.(current);
    }
    return seen;
  };

  it('walks every entry once, with ties on the date', () => {
    const library = many(314);
    const seen = walk(library, {
      limit: 24,
      owner: true,
      shelf: 'watchlist',
      sort: 'newest',
    });
    expect(seen).toHaveLength(314);
    expect(new Set(seen).size).toBe(314);
  });

  it('never repeats an entry when one is added or removed between reads', () => {
    const library = many(100);
    let added = 1000;
    const seen = walk(
      library,
      { limit: 24, owner: true, shelf: 'watchlist', sort: 'az' },
      (current) => {
        // a new show at the top and one removed from the middle
        current.push(entry(added++, 'Aaa new', { watchlistAt: 5 }));
        current.splice(50, 1);
      },
    );
    expect(new Set(seen).size).toBe(seen.length);
    // removals only skip the removed shows themselves
    expect(seen.filter((id) => id < 1000).length).toBeGreaterThanOrEqual(97);
  });

  it('pages back to the start with before', () => {
    const library = many(60);
    const query = {
      limit: 24,
      owner: true,
      shelf: 'watchlist',
      sort: 'az',
    } as const;
    const jumped = queryShelf(library, { ...query, from: '#' });
    expect(jumped.before).toBe(0);
    const last = queryShelf(library, {
      ...query,
      cursor: queryShelf(library, {
        ...query,
        cursor: jumped.nextCursor ?? undefined,
      }).nextCursor!,
    });
    expect(ids(last)).toEqual(
      Array.from({ length: 12 }, (_, index) => 49 + index),
    );
    expect(last.nextCursor).toBeNull();
    expect(last.before).toBe(48);

    const above = queryShelf(library, {
      ...query,
      before: last.prevCursor!,
    });
    expect(ids(above)).toEqual(
      Array.from({ length: 24 }, (_, index) => 25 + index),
    );
    expect(above.before).toBe(24);
    const top = queryShelf(library, { ...query, before: above.prevCursor! });
    expect(ids(top)).toEqual(Array.from({ length: 24 }, (_, i) => i + 1));
    expect(top.prevCursor).toBeNull();
    expect(top.before).toBe(0);
  });

  it('rejects a garbage cursor or one from another sort', () => {
    const query = {
      limit: 24,
      owner: true,
      shelf: 'watchlist',
      sort: 'newest',
    } as const;
    expect(() => queryShelf(LIBRARY, { ...query, cursor: 'junk' })).toThrow(
      LibraryQueryError,
    );
    const azCursor = page({ limit: 1, shelf: 'watchlist' }).nextCursor!;
    expect(() => queryShelf(LIBRARY, { ...query, cursor: azCursor })).toThrow(
      LibraryQueryError,
    );
    const forged = Buffer.from(
      JSON.stringify({ id: 1, k: ['x'], s: 'newest', v: 1 }),
    ).toString('base64url');
    expect(() => queryShelf(LIBRARY, { ...query, cursor: forged })).toThrow(
      LibraryQueryError,
    );
  });
});

describe('the match and the circle', () => {
  it('reads the list ids as the taste match does, the stopped ones too', () => {
    expect(toLibraryIds(LIBRARY)).toEqual({
      favorites: [1, 2],
      inProgress: [1, 3, 4],
      stopped: [4],
      upToDate: [],
      watched: [2, 5, 9],
      watchlist: [6, 7, 8],
    });
  });

  it('is watching their latest show they have not stopped, snoozed or set to wait to binge', () => {
    expect(watchingNow(LIBRARY)).toEqual({
      seriesId: 3,
      slug: 'the-white-lotus',
      title: 'The White Lotus',
    });
    expect(
      watchingNow([
        entry(10, 'Tonnano', { activeAt: 20, waitingAt: 15 }),
        entry(11, 'Dexter: Resurrection', { activeAt: 10 }),
      ]),
    ).toEqual({
      seriesId: 11,
      slug: 'dexter-resurrection',
      title: 'Dexter: Resurrection',
    });
    expect(
      watchingNow([entry(4, 'Severance', { activeAt: 9, stoppedAt: 9 })]),
    ).toBeNull();
    expect(watchingNow([])).toBeNull();
  });
});
