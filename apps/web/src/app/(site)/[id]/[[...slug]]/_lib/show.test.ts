import type { Season, TvSeries } from '@tvseri.es/schemas';
import { describe, expect, it } from 'vitest';

import { toSeasonInfo } from '@/lib/marking/seasonInfo';

import { historySeasons, toShowSummary } from './show';

const season = (seasonNumber: number, episodes: number): Season => ({
  airDate: '2020-06-01T00:00:00.000Z',
  description: '',
  episodes: [],
  hasAired: true,
  id: seasonNumber,
  numberOfAiredEpisodes: episodes,
  numberOfEpisodes: episodes,
  seasonNumber,
  title: seasonNumber === 0 ? 'Specials' : `Season ${seasonNumber}`,
});

const series = (specials?: Season) =>
  ({
    backdropImage: '',
    id: 1,
    nextEpisodeToAir: null,
    seasons: [season(1, 8), season(2, 10)],
    slug: 'show',
    status: 'Ended',
    title: 'Show',
    ...(specials && { specials }),
  }) as unknown as TvSeries;

describe('a show with specials', () => {
  it('lists them last, as season 0, in the page summary and the marking seasons', () => {
    const withSpecials = series(season(0, 3));
    expect(
      toShowSummary(withSpecials).seasons.map((item) => [
        item.seasonNumber,
        item.title,
        item.episodeCount,
        item.airDate,
      ]),
    ).toEqual([
      [1, 'Season 1', 8, '2020-06-01T00:00:00.000Z'],
      [2, 'Season 2', 10, '2020-06-01T00:00:00.000Z'],
      [0, 'Specials', 3, '2020-06-01T00:00:00.000Z'],
    ]);
    expect(toSeasonInfo(withSpecials)).toEqual([
      { airedEpisodeCount: 8, episodeCount: 8, seasonNumber: 1 },
      { airedEpisodeCount: 10, episodeCount: 10, seasonNumber: 2 },
      { airedEpisodeCount: 3, episodeCount: 3, seasonNumber: 0 },
    ]);
  });

  it('has regular seasons only without them', () => {
    expect(
      toShowSummary(series()).seasons.map((item) => item.seasonNumber),
    ).toEqual([1, 2]);
    expect(toSeasonInfo(series()).map((item) => item.seasonNumber)).toEqual([
      1, 2,
    ]);
  });
});

describe('a show TMDB numbers on across seasons', () => {
  it('keeps each season’s first episode number in the summary and the marking seasons', () => {
    const numberedOn = {
      ...series(),
      seasons: [season(1, 32), { ...season(2, 21), firstEpisodeNumber: 33 }],
    } as unknown as TvSeries;
    expect(
      toShowSummary(numberedOn).seasons.map((item) => item.firstEpisodeNumber),
    ).toEqual([undefined, 33]);
    expect(toSeasonInfo(numberedOn)).toEqual([
      { airedEpisodeCount: 32, episodeCount: 32, seasonNumber: 1 },
      {
        airedEpisodeCount: 21,
        episodeCount: 21,
        firstEpisodeNumber: 33,
        seasonNumber: 2,
      },
    ]);
  });
});

describe('a placeholder season (Dept. Q: S2 renewed, one undated TBA episode)', () => {
  const placeholder: Season = {
    ...season(2, 0),
    airDate: '',
    hasAired: false,
    numberOfEpisodes: 1,
  };
  const deptQ = {
    ...series(),
    seasons: [season(1, 9), placeholder],
  } as TvSeries;

  it('stays listed, marked as one, in the page summary and the marking seasons', () => {
    expect(
      toShowSummary(deptQ).seasons.map((item) => item.placeholder),
    ).toEqual([undefined, true]);
    expect(toSeasonInfo(deptQ)).toEqual([
      { airedEpisodeCount: 9, episodeCount: 9, seasonNumber: 1 },
      {
        airedEpisodeCount: 0,
        episodeCount: 1,
        placeholder: true,
        seasonNumber: 2,
      },
    ]);
  });

  it('has no section in the watch history: nothing in it can be marked', () => {
    expect(
      historySeasons(toShowSummary(deptQ).seasons).map(
        (item) => item.seasonNumber,
      ),
    ).toEqual([1]);
  });

  it('is no placeholder once dated, its own date or its next episode’s', () => {
    const dated = {
      ...deptQ,
      seasons: [season(1, 9), { ...placeholder, airDate: '2027-03-01' }],
    } as TvSeries;
    const nextDated = {
      ...deptQ,
      nextEpisodeToAir: {
        airDate: '2027-03-01',
        episodeNumber: 1,
        seasonNumber: 2,
      },
    } as TvSeries;
    for (const show of [dated, nextDated]) {
      expect(toSeasonInfo(show)[1]?.placeholder).toBeUndefined();
      expect(toShowSummary(show).seasons[1]?.placeholder).toBeUndefined();
    }
  });
});

describe('a season that has started by its date, none counted as aired', () => {
  // TMDB's last episode a special: the aired count's floor leaves S2 at 0
  const startedByDate = {
    ...series(),
    seasons: [season(1, 8), { ...season(2, 0), numberOfEpisodes: 10 }],
  } as TvSeries;
  const toStart = {
    ...series(),
    seasons: [
      season(1, 8),
      {
        ...season(2, 0),
        airDate: '2027-01-06',
        hasAired: false,
        numberOfEpisodes: 1,
      },
    ],
  } as TvSeries;

  it('is flagged started, so every total counts it', () => {
    expect(toSeasonInfo(startedByDate)[1]?.started).toBe(true);
    expect(toShowSummary(startedByDate).seasons[1]?.started).toBe(true);
  });

  it('a season still to start is not', () => {
    expect(toSeasonInfo(toStart)[1]?.started).toBeUndefined();
    expect(toShowSummary(toStart).seasons[1]?.started).toBeUndefined();
  });
});
