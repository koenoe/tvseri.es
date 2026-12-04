import { describe, expect, it } from 'vitest';

import { circleStateOf, shelfCounts } from './entry';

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
          stoppedAt: 5,
          title: '',
          watchlistAt: null,
        },
      ]),
    ).toEqual({
      all: 1,
      favourites: 0,
      finished: 0,
      stopped: 1,
      watching: 0,
      watchlist: 0,
    });
  });
});
