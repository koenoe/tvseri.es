import { describe, expect, it } from 'vitest';

import {
  hasStartedSeries,
  OWNER_EMPTY_COPY,
  watchlistEmptyCopy,
} from './shelfCopy';

const NONE = { finished: 0, stopped: 0, 'up-to-date': 0, watching: 0 };

describe('hasStartedSeries', () => {
  it('is false with nothing started on any shelf', () => {
    expect(hasStartedSeries(NONE)).toBe(false);
    // an API from before Up to date
    expect(hasStartedSeries({ finished: 0, stopped: 0, watching: 0 })).toBe(
      false,
    );
  });

  it('is true with a series watching or caught up', () => {
    expect(hasStartedSeries({ ...NONE, watching: 1 })).toBe(true);
    expect(hasStartedSeries({ ...NONE, 'up-to-date': 3 })).toBe(true);
  });

  it('is true when everything started is stopped or finished', () => {
    expect(hasStartedSeries({ ...NONE, stopped: 1 })).toBe(true);
    expect(hasStartedSeries({ ...NONE, finished: 2 })).toBe(true);
  });
});

describe('watchlistEmptyCopy', () => {
  it('is plain for someone who has not started anything', () => {
    expect(watchlistEmptyCopy(false)).toEqual({
      sub: 'Series you save land here.',
      title: 'Nothing saved yet',
    });
  });

  it('says all clear for someone with series under way', () => {
    expect(watchlistEmptyCopy(true)).toBe(OWNER_EMPTY_COPY.watchlist);
    expect(watchlistEmptyCopy(true).title).toMatch(/^All clear/);
  });
});
