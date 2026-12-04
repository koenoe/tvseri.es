import type { AlmostDoneItem } from '@tvseri.es/schemas';
import { describe, expect, it } from 'vitest';

import type { SeriesBase } from '@/lib/marking/types';
import { liveAlmostDone } from './live';

/** The overview's row: season 1 of 6, E05 and E06 to go */
const item: AlmostDoneItem = {
  code: 'S01E05',
  posterImage: '',
  season: 1,
  seasonTotal: 6,
  seriesId: 1,
  slug: 'show',
  timeLeftMinutes: 95,
  title: 'Show',
  toGo: 2,
  unwatchedEpisodes: [5, 6],
};

/** Season 1's minutes as Up next sends them (index = episode − 1) */
const RUNTIMES = [40, 40, 40, 40, 50, 45];

/** The show in the store: E01–E04 seen when the overview was read, plus `watched` */
const view = (
  watched: ReadonlyArray<string> = [],
  skipped: ReadonlyArray<string> = [],
): SeriesBase => ({
  over: false,
  prefs: null,
  seasons: [
    { airedEpisodeCount: 6, episodeCount: 6, seasonNumber: 1 },
    { airedEpisodeCount: 8, episodeCount: 8, seasonNumber: 2 },
  ],
  seriesId: 1,
  skipped: skipped as SeriesBase['skipped'],
  status: null,
  watched: Object.fromEntries(
    ['S01E01', 'S01E02', 'S01E03', 'S01E04', ...watched].map((code) => [
      code,
      { runtime: 40, watchedAt: 1 },
    ]),
  ),
});

describe('liveAlmostDone', () => {
  it('is the server item while none of its episodes has a mark', () => {
    expect(liveAlmostDone(item, undefined, RUNTIMES)).toBe(item);
    expect(liveAlmostDone(item, view(), RUNTIMES)).toBe(item);
    // a mark in another season changes nothing here
    expect(liveAlmostDone(item, view(['S02E01']), RUNTIMES)).toBe(item);
  });

  it('moves on to the next episode after a mark, the time left with it', () => {
    expect(liveAlmostDone(item, view(['S01E05']), RUNTIMES)).toEqual({
      ...item,
      code: 'S01E06',
      timeLeftMinutes: 45,
      toGo: 1,
      unwatchedEpisodes: [6],
    });
  });

  it('counts a skip as done, as the overview does', () => {
    expect(liveAlmostDone(item, view([], ['S01E05']), RUNTIMES)).toMatchObject({
      code: 'S01E06',
      toGo: 1,
    });
  });

  it('keeps Next up on the first one left when a later one is marked', () => {
    expect(liveAlmostDone(item, view(['S01E06']), RUNTIMES)).toMatchObject({
      code: 'S01E05',
      timeLeftMinutes: 50,
      toGo: 1,
      unwatchedEpisodes: [5],
    });
  });

  it('says no time when the season’s minutes are not known', () => {
    expect(
      liveAlmostDone(item, view(['S01E05']), undefined)?.timeLeftMinutes,
    ).toBeNull();
  });

  it('leaves the lane once the season is finished', () => {
    expect(
      liveAlmostDone(item, view(['S01E05', 'S01E06']), RUNTIMES),
    ).toBeNull();
  });

  it('reads a season TMDB numbers on across seasons', () => {
    const later: AlmostDoneItem = {
      ...item,
      code: 'S02E14',
      firstEpisodeNumber: 9,
      season: 2,
      seasonTotal: 6,
      timeLeftMinutes: 60,
      unwatchedEpisodes: [13, 14],
    };
    const shifted: SeriesBase = {
      ...view(),
      seasons: [
        {
          airedEpisodeCount: 6,
          episodeCount: 6,
          firstEpisodeNumber: 9,
          seasonNumber: 2,
        },
      ],
      watched: { S02E13: { runtime: 30, watchedAt: 1 } },
    };
    const runtimes = [0, 0, 0, 0, 0, 0, 0, 0, 30, 30, 30, 30, 30, 30];
    expect(liveAlmostDone(later, shifted, runtimes)).toMatchObject({
      code: 'S02E14',
      timeLeftMinutes: 30,
      toGo: 1,
      unwatchedEpisodes: [14],
    });
  });
});
