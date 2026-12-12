import { describe, expect, it } from 'vitest';

import {
  hasSeriesUnderway,
  OWNER_EMPTY_COPY,
  watchlistEmptyCopy,
} from './shelfCopy';

describe('hasSeriesUnderway', () => {
  it('is false with nothing watching or up to date', () => {
    expect(hasSeriesUnderway({ watching: 0 })).toBe(false);
    expect(hasSeriesUnderway({ upToDate: 0, watching: 0 })).toBe(false);
  });

  it('is true with a series watching or caught up', () => {
    expect(hasSeriesUnderway({ watching: 1 })).toBe(true);
    expect(hasSeriesUnderway({ upToDate: 3, watching: 0 })).toBe(true);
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
