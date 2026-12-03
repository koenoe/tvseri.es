import { describe, expect, it } from 'vitest';

import { circleStateOf } from './entry';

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
