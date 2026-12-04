import { LIBRARY_SHELVES } from '@tvseri.es/schemas';
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import {
  circleStateOf,
  isOnShelf,
  type LibraryEntry,
  shelfCounts,
  shelfDate,
  shelvesOf,
} from './entry';

const date = fc.option(fc.integer({ max: 2_000_000_000_000, min: 1 }), {
  nil: null,
});

const arbitraryEntry: fc.Arbitrary<LibraryEntry> = fc.record({
  activeAt: date,
  favouriteAt: date,
  finishedAt: date,
  id: fc.integer({ max: 1_000_000, min: 1 }),
  posterPath: fc.constant(null),
  slug: fc.constant(''),
  snoozedAt: date,
  snoozedUntil: date,
  stoppedAt: date,
  title: fc.constant(''),
  upToDateAt: date,
  watchlistAt: date,
});

describe('isOnShelf', () => {
  it('puts a snoozed show on Snoozed only while it is in progress, and never on Watching', () => {
    fc.assert(
      fc.property(arbitraryEntry, (entry) => {
        if (isOnShelf(entry, 'snoozed')) {
          expect(entry.activeAt).not.toBeNull();
          expect(isOnShelf(entry, 'watching')).toBe(false);
        }
        if (entry.snoozedAt !== null && entry.activeAt !== null) {
          expect(isOnShelf(entry, 'snoozed')).toBe(true);
        }
      }),
    );
  });

  it('puts a show on Up to date by its Up to date item, apart from Finished', () => {
    fc.assert(
      fc.property(arbitraryEntry, (entry) => {
        expect(isOnShelf(entry, 'up-to-date')).toBe(entry.upToDateAt !== null);
        expect(isOnShelf(entry, 'finished')).toBe(entry.finishedAt !== null);
      }),
    );
  });

  it('dates a show on a shelf by that shelf’s own date', () => {
    fc.assert(
      fc.property(arbitraryEntry, (entry) => {
        if (isOnShelf(entry, 'up-to-date')) {
          expect(shelfDate(entry, 'up-to-date')).toBe(entry.upToDateAt);
        }
        if (isOnShelf(entry, 'snoozed')) {
          expect(shelfDate(entry, 'snoozed')).toBe(entry.snoozedAt);
        }
        for (const shelf of LIBRARY_SHELVES) {
          expect(shelfDate(entry, 'all')).toBeGreaterThanOrEqual(
            isOnShelf(entry, shelf) ? shelfDate(entry, shelf) : 0,
          );
        }
      }),
    );
  });
});

const NONE = {
  favourite: false,
  finished: false,
  stopped: false,
  watching: false,
  watchlist: false,
};

describe('circleStateOf', () => {
  it('is the strongest state: favourite, then stopped, watching, finished, wants', () => {
    expect(
      circleStateOf({
        ...NONE,
        favourite: true,
        watching: true,
        watchlist: true,
      }),
    ).toBe('favourite');
    // a heart wins over a stop; a stop over the finish it caught up to
    expect(circleStateOf({ ...NONE, favourite: true, stopped: true })).toBe(
      'favourite',
    );
    expect(circleStateOf({ ...NONE, finished: true, stopped: true })).toBe(
      'stopped',
    );
    expect(circleStateOf({ ...NONE, finished: true, watching: true })).toBe(
      'watching',
    );
    expect(circleStateOf({ ...NONE, finished: true, watchlist: true })).toBe(
      'finished',
    );
    expect(circleStateOf({ ...NONE, watchlist: true })).toBe('wants');
  });

  it('reads Up to date before Finished, and a snooze as still watching', () => {
    expect(circleStateOf({ ...NONE, upToDate: true, watchlist: true })).toBe(
      'up-to-date',
    );
    // a set-aside show is still theirs to watch
    expect(circleStateOf({ ...NONE, snoozed: true, watchlist: true })).toBe(
      'watching',
    );
  });

  it('is null when the show is on none of them', () => {
    expect(circleStateOf(NONE)).toBeNull();
  });
});

describe('shelfCounts', () => {
  it('counts a stop in no list on Stopped and All only', () => {
    expect(
      shelfCounts([
        {
          activeAt: null,
          favouriteAt: null,
          finishedAt: null,
          id: 1,
          posterPath: null,
          slug: '',
          snoozedAt: null,
          snoozedUntil: null,
          stoppedAt: 5,
          title: '',
          upToDateAt: null,
          watchlistAt: null,
        },
      ]),
    ).toEqual({
      all: 1,
      favourites: 0,
      finished: 0,
      snoozed: 0,
      stopped: 1,
      'up-to-date': 0,
      watching: 0,
      watchlist: 0,
    });
  });

  it('counts Up to date and Snoozed, a snoozed show off Watching', () => {
    const blank = {
      activeAt: null,
      favouriteAt: null,
      finishedAt: null,
      posterPath: null,
      slug: '',
      snoozedAt: null,
      snoozedUntil: null,
      stoppedAt: null,
      title: '',
      upToDateAt: null,
      watchlistAt: null,
    };
    expect(
      shelfCounts([
        { ...blank, id: 1, upToDateAt: 5 },
        { ...blank, activeAt: 4, id: 2, snoozedAt: 6, snoozedUntil: 9 },
        { ...blank, activeAt: 4, id: 3 },
      ]),
    ).toMatchObject({ snoozed: 1, 'up-to-date': 1, watching: 1 });
  });
});

describe('shelvesOf', () => {
  it('says a show is up to date or snoozed', () => {
    const entry = {
      activeAt: null,
      favouriteAt: null,
      finishedAt: null,
      id: 1,
      posterPath: null,
      slug: '',
      snoozedAt: null,
      snoozedUntil: null,
      stoppedAt: null,
      title: '',
      upToDateAt: 5,
      watchlistAt: null,
    };
    expect(shelvesOf(entry)).toMatchObject({
      snoozed: false,
      upToDate: true,
    });
    expect(
      shelvesOf({ ...entry, activeAt: 4, snoozedAt: 6, upToDateAt: null }),
    ).toMatchObject({ snoozed: true, upToDate: false, watching: false });
  });
});
