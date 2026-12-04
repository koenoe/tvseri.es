import type { OutNowItem } from '@tvseri.es/schemas';
import { describe, expect, it } from 'vitest';

import type { SeriesBase } from '@/lib/marking/types';
import { liveOutNow } from './live';

/** A new episode: S01E08, the latest */
const episode: OutNowItem = {
  airDate: '2026-11-20',
  code: 'S01E08',
  episode: 8,
  kind: 'episode',
  posterImage: '',
  runtimeMinutes: 50,
  season: 1,
  seriesId: 1,
  slug: 'show',
  title: 'Show',
};

/** Season 2 complete, all 4 of its episodes waiting */
const season: OutNowItem = {
  airDate: '2026-11-20',
  episodes: 4,
  kind: 'season-complete',
  posterImage: '',
  runtimeMinutes: 190,
  season: 2,
  seriesId: 1,
  slug: 'show',
  title: 'Show',
};

const RUNTIMES = [40, 50, 50, 50];

/** Season 1 seen up to E07 when the overview was read, plus `watched` */
const view = (
  watched: ReadonlyArray<string> = [],
  skipped: ReadonlyArray<string> = [],
): SeriesBase => ({
  over: false,
  prefs: null,
  seasons: [
    { airedEpisodeCount: 8, episodeCount: 8, seasonNumber: 1 },
    { airedEpisodeCount: 4, episodeCount: 4, seasonNumber: 2 },
  ],
  seriesId: 1,
  skipped: skipped as SeriesBase['skipped'],
  status: null,
  watched: Object.fromEntries(
    [1, 2, 3, 4, 5, 6, 7]
      .map((n) => `S01E0${n}`)
      .concat(watched)
      .map((code) => [code, { runtime: 40, watchedAt: 1 }]),
  ),
});

describe('liveOutNow', () => {
  it('is the server row while nothing it shows has a mark', () => {
    expect(liveOutNow(episode, undefined, undefined)).toBe(episode);
    expect(liveOutNow(episode, view(), undefined)).toBe(episode);
    expect(liveOutNow(season, undefined, RUNTIMES)).toBe(season);
  });

  it('takes a new episode out once it has a mark', () => {
    expect(liveOutNow(episode, view(['S01E08']), undefined)).toBeNull();
    expect(liveOutNow(episode, view([], ['S01E08']), undefined)).toBeNull();
  });

  it('counts a full season down as its episodes get marks', () => {
    expect(liveOutNow(season, view(['S01E08']), RUNTIMES)).toEqual(season);
    expect(liveOutNow(season, view(['S01E08', 'S02E01']), RUNTIMES)).toEqual({
      ...season,
      episodes: 3,
      runtimeMinutes: 150,
    });
    expect(
      liveOutNow(season, view(['S01E08', 'S02E01']), undefined)?.runtimeMinutes,
    ).toBeNull();
  });

  it('takes a full season out once every episode has a mark', () => {
    const all = ['S02E01', 'S02E02', 'S02E03', 'S02E04'];
    expect(liveOutNow(season, view(all), RUNTIMES)).toBeNull();
  });
});
