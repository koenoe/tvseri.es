import type { UpNextItem } from '@tvseri.es/schemas';
import { describe, expect, it } from 'vitest';

import { bingeRowFact, upNextWait } from './upNextWait';

const ITEM: UpNextItem = {
  code: 'S04E01',
  episode: 1,
  isLatest: false,
  lastWatchedAt: 1,
  lastWatchedCode: 'S03E10',
  nextSeasonTba: false,
  nextToAir: { airDate: '2026-12-04', episode: 8, season: 4 },
  posterImage: '',
  runtime: 44,
  season: 4,
  seasonDone: 0,
  seasonFinale: false,
  seasonTotal: 10,
  seasonWatched: 0,
  seriesId: 153312,
  slug: 'tulsa-king',
  timeLeftMinutes: 308,
  title: 'Tulsa King',
  toWatch: 7,
};

describe('upNextWait: B’s data on an Up next tile', () => {
  it('passes the binge day the overview sent, with the item’s season', () => {
    expect(
      upNextWait({ ...ITEM, binge: { count: 10, date: '2026-12-18' } }),
    ).toEqual({ binge: { count: 10, date: '2026-12-18', season: 4 } });
  });

  it('keeps B’s slot for an airing show the overview sent none for', () => {
    expect(upNextWait(ITEM)).toEqual({ mayWait: true });
    expect(upNextWait({ ...ITEM, nextToAir: null })).toEqual({
      mayWait: false,
    });
  });
});

describe('bingeRowFact: the In progress row’s drip', () => {
  it('"7 of 10 out · all out Dec 18"', () => {
    expect(
      bingeRowFact({ ...ITEM, binge: { count: 10, date: '2026-12-18' } }),
    ).toBe('7 of 10 out · all out Dec 18');
    expect(bingeRowFact({ ...ITEM, binge: { count: 10, date: null } })).toBe(
      '7 of 10 out',
    );
    expect(bingeRowFact(ITEM)).toBeNull();
  });
});
