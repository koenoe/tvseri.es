import { describe, expect, it } from 'vitest';

import { circleStateOf } from './entry';

const NONE = {
  activeAt: null,
  favouriteAt: null,
  finishedAt: null,
  hiddenAt: null,
  watchlistAt: null,
};

describe('circleStateOf', () => {
  it('is the strongest state: loves, then watching, finished, wants', () => {
    expect(
      circleStateOf({ ...NONE, activeAt: 2, favouriteAt: 1, watchlistAt: 3 }),
    ).toBe('loves');
    expect(circleStateOf({ ...NONE, activeAt: 2, finishedAt: 1 })).toBe(
      'watching',
    );
    expect(circleStateOf({ ...NONE, finishedAt: 1, watchlistAt: 3 })).toBe(
      'finished',
    );
    expect(circleStateOf({ ...NONE, watchlistAt: 3 })).toBe('wants');
  });

  it('a hidden In progress show is not watching', () => {
    expect(circleStateOf({ ...NONE, activeAt: 2, hiddenAt: 5 })).toBeNull();
    expect(
      circleStateOf({ ...NONE, activeAt: 2, hiddenAt: 5, watchlistAt: 1 }),
    ).toBe('wants');
  });

  it('is null when the show is on none of them', () => {
    expect(circleStateOf(NONE)).toBeNull();
  });
});
