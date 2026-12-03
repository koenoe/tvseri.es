import { describe, expect, it } from 'vitest';

import { circleStateOf } from './entry';

const NONE = {
  favourite: false,
  finished: false,
  watching: false,
  watchlist: false,
};

describe('circleStateOf', () => {
  it('is the strongest state: favourite, then watching, finished, wants', () => {
    expect(
      circleStateOf({
        ...NONE,
        favourite: true,
        watching: true,
        watchlist: true,
      }),
    ).toBe('favourite');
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
