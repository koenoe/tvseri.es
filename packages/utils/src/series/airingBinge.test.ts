import { describe, expect, it } from 'vitest';

import { airingBingeOf, type BingeSeries } from './airingBinge';

const NOW = Date.parse('2026-12-02T12:00:00Z');

const iso = (date: string) => `${date}T00:00:00.000Z`;

/** Tulsa King S4: ten weekly from Fri Oct 16, 2026; the tenth Fri Dec 18 */
const DATES = Array.from({ length: 10 }, (_, index) =>
  new Date(Date.parse('2026-10-16') + index * 7 * 86_400_000)
    .toISOString()
    .slice(0, 10),
);
const episodes = DATES.map((date, index) => ({
  airDate: iso(date),
  episodeNumber: index + 1,
  ...(index === 9 && { episodeType: 'finale' as const }),
}));

const SEASON = {
  airDate: '2026-10-16',
  numberOfAiredEpisodes: 7,
  numberOfEpisodes: 10,
  seasonNumber: 4,
};

const series: BingeSeries = {
  lastEpisodeToAir: {
    airDate: iso('2026-11-27'),
    episodeNumber: 7,
    seasonNumber: 4,
  },
  nextEpisodeToAir: {
    airDate: iso('2026-12-04'),
    episodeNumber: 8,
    seasonNumber: 4,
  },
  seasons: [SEASON],
  status: 'Returning Series',
};

describe('airingBingeOf: the season a member can wait out, and its binge day', () => {
  it('is the airing weekly season with the day all of it is out', () => {
    expect(airingBingeOf(series, episodes, NOW)).toEqual({
      count: 10,
      date: '2026-12-18',
      season: 4,
    });
  });

  it('has no date while TMDB doesn’t mark the last listed episode the finale', () => {
    const unmarked = episodes.map(({ airDate, episodeNumber }) => ({
      airDate,
      episodeNumber,
    }));
    expect(airingBingeOf(series, unmarked, NOW)).toEqual({
      count: 10,
      date: null,
      season: 4,
    });
  });

  it('dates a season as long as the one before, unmarked (Dexter: Resurrection S2)', () => {
    const unmarked = episodes.map(({ airDate, episodeNumber }) => ({
      airDate,
      episodeNumber,
    }));
    const previous = { ...SEASON, numberOfEpisodes: 10, seasonNumber: 3 };
    expect(
      airingBingeOf({ ...series, seasons: [previous, SEASON] }, unmarked, NOW),
    ).toEqual({ count: 10, date: '2026-12-18', season: 4 });
  });

  it('never matches a placeholder as the season before (undated, nothing aired)', () => {
    const unmarked = episodes.map(({ airDate, episodeNumber }) => ({
      airDate,
      episodeNumber,
    }));
    const placeholder = {
      airDate: '',
      numberOfAiredEpisodes: 0,
      numberOfEpisodes: 10,
      placeholder: true as const,
      seasonNumber: 3,
    };
    expect(
      airingBingeOf(
        { ...series, seasons: [placeholder, SEASON] },
        unmarked,
        NOW,
      ),
    ).toEqual({ count: 10, date: null, season: 4 });
  });

  it('is nothing once the season is all out', () => {
    const done = {
      ...series,
      lastEpisodeToAir: {
        airDate: iso('2026-12-18'),
        episodeNumber: 10,
        episodeType: 'finale' as const,
        seasonNumber: 4,
      },
      nextEpisodeToAir: null,
      seasons: [{ ...SEASON, numberOfAiredEpisodes: 10 }],
    };
    expect(
      airingBingeOf(done, episodes, Date.parse('2026-12-18T12:00:00Z')),
    ).toBeNull();
  });

  it('is nothing for a season out in one day, or with nothing coming', () => {
    const oneDay = episodes.map((episode) => ({
      ...episode,
      airDate: iso('2026-10-16'),
    }));
    expect(airingBingeOf(series, oneDay, NOW)).toBeNull();
    expect(
      airingBingeOf(
        { ...series, lastEpisodeToAir: null, nextEpisodeToAir: null },
        episodes,
        NOW,
      ),
    ).toBeNull();
  });

  it('is the announced season before its premiere', () => {
    const announced = {
      ...series,
      lastEpisodeToAir: null,
      nextEpisodeToAir: {
        airDate: iso('2026-10-16'),
        episodeNumber: 1,
        seasonNumber: 4,
      },
      seasons: [{ ...SEASON, numberOfAiredEpisodes: 0 }],
    };
    expect(
      airingBingeOf(announced, episodes, Date.parse('2026-10-01T12:00:00Z')),
    ).toEqual({ count: 10, date: '2026-12-18', season: 4 });
  });
});
