import type { ComingUpItem } from '@tvseri.es/schemas';
import { describe, expect, it } from 'vitest';

import { thisWeekOf } from '@/lib/home/thisWeek';

const airing = (
  seriesId: number,
  daysToGo: number,
  episode = 1,
): ComingUpItem => ({
  date: `2026-12-${String(1 + daysToGo).padStart(2, '0')}`,
  daysToGo,
  episode,
  kind: 'episode',
  onWatchlist: false,
  posterImage: '',
  provider: null,
  release: 'weekly',
  season: 1,
  seriesId,
  slug: `show-${seriesId}`,
  title: `Show ${seriesId}`,
});

const ids = (items: ReadonlyArray<ComingUpItem>) =>
  items.map((item) => item.seriesId);

describe('thisWeekOf', () => {
  it('keeps the next seven days, today first, in date order', () => {
    const items = thisWeekOf([
      airing(1, 3),
      airing(2, 0),
      airing(3, 6),
      airing(4, 7),
      airing(5, 1),
    ]);
    expect(ids(items)).toEqual([2, 5, 1, 3]);
  });

  it('draws eight at most', () => {
    const items = thisWeekOf(
      Array.from({ length: 12 }, (_, index) => airing(index + 1, index % 7)),
    );
    expect(items).toHaveLength(8);
  });

  it('leaves out a day that has passed', () => {
    expect(
      ids(
        thisWeekOf([airing(1, -1), airing(2, 0), airing(3, 1), airing(4, 2)]),
      ),
    ).toEqual([2, 3, 4]);
  });

  it('keeps one show’s two airings on two days', () => {
    expect(
      ids(
        thisWeekOf([
          airing(1, 0, 4),
          airing(1, 2, 5),
          airing(2, 3),
          airing(3, 4),
        ]),
      ),
    ).toEqual([1, 1, 2, 3]);
  });

  it('is no row with fewer than three series, however many days they air', () => {
    expect(thisWeekOf([airing(1, 0), airing(2, 1), airing(3, 9)])).toEqual([]);
    expect(
      thisWeekOf([airing(1, 0, 4), airing(1, 2, 5), airing(2, 3)]),
    ).toEqual([]);
  });
});
