import type { AlmostDoneItem } from '@tvseri.es/schemas';
import { describe, expect, it } from 'vitest';

import type { SeriesBase } from '@/lib/marking/types';
import type { UpNextProof } from '@/lib/marking/upNext';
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

/**
 * The show's Up next item on season 1: seasons 1 and 2 all out, season 1's
 * six aired, its minutes (index = episode − 1)
 */
const PROOF: UpNextProof = {
  allOutSeasons: [1, 2],
  season: { airedCount: 6, episodeCount: 6, seasonNumber: 1 },
  seasonRuntimes: [40, 40, 40, 40, 50, 45],
};

/** The show in the store: E01–E04 seen when the overview was read, plus `watched` */
const view = (
  watched: ReadonlyArray<string> = [],
  skipped: ReadonlyArray<string> = [],
  seen: ReadonlyArray<string> = ['S01E01', 'S01E02', 'S01E03', 'S01E04'],
  seasons: SeriesBase['seasons'] = [
    { airedEpisodeCount: 6, episodeCount: 6, seasonNumber: 1 },
    { airedEpisodeCount: 8, episodeCount: 8, seasonNumber: 2 },
  ],
): SeriesBase => ({
  over: false,
  prefs: null,
  seasons,
  seriesId: 1,
  skipped: skipped as SeriesBase['skipped'],
  status: null,
  watched: Object.fromEntries(
    [...seen, ...watched].map((code) => [code, { runtime: 40, watchedAt: 1 }]),
  ),
});

describe('liveAlmostDone', () => {
  it('is the server item while none of its episodes has a mark', () => {
    expect(liveAlmostDone(item, undefined, PROOF)).toBe(item);
    expect(liveAlmostDone(item, view(), PROOF)).toBe(item);
    // a mark in another season changes nothing here
    expect(liveAlmostDone(item, view(['S02E01']), PROOF)).toBe(item);
  });

  it('moves on to the next episode after a mark, the time left with it', () => {
    expect(liveAlmostDone(item, view(['S01E05']), PROOF)).toEqual({
      ...item,
      code: 'S01E06',
      timeLeftMinutes: 45,
      toGo: 1,
      unwatchedEpisodes: [6],
    });
  });

  it('counts a skip as done, as the overview does', () => {
    expect(liveAlmostDone(item, view([], ['S01E05']), PROOF)).toMatchObject({
      code: 'S01E06',
      toGo: 1,
    });
  });

  it('keeps Next up on the first one left when a later one is marked', () => {
    expect(liveAlmostDone(item, view(['S01E06']), PROOF)).toMatchObject({
      code: 'S01E05',
      timeLeftMinutes: 50,
      toGo: 1,
      unwatchedEpisodes: [5],
    });
  });

  it('says no time when the season’s minutes are not known', () => {
    expect(
      liveAlmostDone(item, view(['S01E05']), {
        ...PROOF,
        seasonRuntimes: undefined,
      })?.timeLeftMinutes,
    ).toBeNull();
  });

  it('leaves the lane once the season is finished', () => {
    expect(liveAlmostDone(item, view(['S01E05', 'S01E06']), PROOF)).toBeNull();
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
      // E09 to E12 seen when the overview was read, E13 since
      watched: Object.fromEntries(
        ['S02E09', 'S02E10', 'S02E11', 'S02E12', 'S02E13'].map((code) => [
          code,
          { runtime: 30, watchedAt: 1 },
        ]),
      ),
    };
    const proof: UpNextProof = {
      allOutSeasons: [2],
      season: {
        airedCount: 6,
        episodeCount: 6,
        firstEpisodeNumber: 9,
        seasonNumber: 2,
      },
      seasonRuntimes: [0, 0, 0, 0, 0, 0, 0, 0, 30, 30, 30, 30, 30, 30],
    };
    expect(liveAlmostDone(later, shifted, proof)).toMatchObject({
      code: 'S02E14',
      timeLeftMinutes: 30,
      toGo: 1,
      unwatchedEpisodes: [14],
    });
  });

  it('is the server item on a seed a day behind on the season', () => {
    const behind = view([], [], undefined, [
      { airedEpisodeCount: 5, episodeCount: 5, seasonNumber: 1 },
      { airedEpisodeCount: 8, episodeCount: 8, seasonNumber: 2 },
    ]);
    expect(liveAlmostDone(item, behind, PROOF)).toBe(item);
  });

  it('comes back to an episode unmarked earlier in the season', () => {
    const unmarked = view(['S01E05'], [], ['S01E01', 'S01E02', 'S01E03']);
    expect(liveAlmostDone(item, unmarked, PROOF)).toMatchObject({
      code: 'S01E04',
      timeLeftMinutes: 85,
      toGo: 2,
      unwatchedEpisodes: [4, 6],
    });
  });

  it('moves on to the next season when it is all out with one or two left', () => {
    const nearly = view(
      ['S01E05', 'S01E06'],
      [],
      ['S01E01', 'S01E02', 'S01E03', 'S01E04', ...codes(2, 6)],
    );
    expect(liveAlmostDone(item, nearly, PROOF)).toMatchObject({
      code: 'S02E07',
      season: 2,
      seasonTotal: 8,
      // Up next sent season 1's minutes only
      timeLeftMinutes: null,
      toGo: 2,
      unwatchedEpisodes: [7, 8],
    });
  });

  it('leaves the lane once a show has three or more to go', () => {
    const reopened = view([], [], ['S01E01', 'S01E02', 'S01E03']);
    expect(liveAlmostDone(item, reopened, PROOF)).toBeNull();
  });
});

/** A season's first `count` codes */
function codes(season: number, count: number) {
  return Array.from(
    { length: count },
    (_, index) => `S0${season}E0${index + 1}`,
  );
}
