import { describe, expect, it } from 'vitest';

import { comingSeasonOf, firstSeasonAfter, seasonsOutlook } from './seasons';

const season = (seasonNumber: number, started: boolean) => ({
  seasonNumber,
  started,
});

describe('seasonsOutlook', () => {
  it('counts one season and S02 renewed when TMDB lists an unaired S2', () => {
    expect(
      seasonsOutlook('Returning Series', [season(1, true), season(2, false)]),
    ).toEqual({ airedSeasons: 1, renewedSeason: 2 });
  });

  it('guesses no season when nothing after the last aired one is listed', () => {
    expect(
      seasonsOutlook('Returning Series', [season(1, true), season(2, true)]),
    ).toEqual({ airedSeasons: 2, renewedSeason: null });
  });

  it('names a listed S3 after two aired seasons', () => {
    expect(
      seasonsOutlook('Returning Series', [
        season(1, true),
        season(2, true),
        season(3, false),
      ]),
    ).toEqual({ airedSeasons: 2, renewedSeason: 3 });
  });

  it('is never a renewal for a show that ended or was cancelled', () => {
    for (const status of ['Ended', 'Canceled']) {
      expect(
        seasonsOutlook(status, [season(1, true), season(2, false)]),
      ).toEqual({
        airedSeasons: 1,
        renewedSeason: null,
      });
    }
  });

  it('keeps the listed count for a show with nothing aired yet', () => {
    expect(seasonsOutlook('In Production', [season(1, false)])).toEqual({
      airedSeasons: 1,
      renewedSeason: null,
    });
    expect(seasonsOutlook('Returning Series', [season(1, false)])).toEqual({
      airedSeasons: 1,
      renewedSeason: null,
    });
  });

  it('counts no placeholder season before anything has aired', () => {
    expect(
      seasonsOutlook('In Production', [
        { placeholder: true, seasonNumber: 1, started: false },
      ]),
    ).toEqual({ airedSeasons: 0, renewedSeason: null });
  });

  it('reads Dept. Q as one season and S02 renewed, its S2 a placeholder', () => {
    expect(
      seasonsOutlook('Returning Series', [
        season(1, true),
        { placeholder: true, seasonNumber: 2, started: false },
      ]),
    ).toEqual({ airedSeasons: 1, renewedSeason: 2 });
  });

  it('is nothing without seasons', () => {
    expect(seasonsOutlook('Returning Series', [])).toEqual({
      airedSeasons: 0,
      renewedSeason: null,
    });
  });
});

describe('firstSeasonAfter', () => {
  it('is the lowest listed season above the given one, in any order', () => {
    expect(firstSeasonAfter([4, 1, 3, 2], 2)).toBe(3);
  });

  it('is null when none is listed above it', () => {
    expect(firstSeasonAfter([1, 2], 2)).toBeNull();
  });
});

describe('comingSeasonOf', () => {
  const aired = (seasonNumber: number, done: number, episodes: number) => ({
    aired: done,
    episodes,
    seasonNumber,
    started: done > 0,
  });

  it('is the listed season after the last one that started', () => {
    expect(
      comingSeasonOf([aired(1, 8, 8), aired(2, 8, 8), season(3, false)]),
    ).toEqual({ listed: true, resumes: false, season: 3 });
  });

  it('is the one after the last started when nothing more is listed', () => {
    expect(comingSeasonOf([aired(1, 8, 8), aired(2, 8, 8)])).toEqual({
      listed: false,
      resumes: false,
      season: 3,
    });
  });

  it('is the rest of a split season: its latest season stopped with episodes still listed', () => {
    expect(
      comingSeasonOf([aired(1, 8, 8), aired(2, 4, 8), season(3, false)]),
    ).toEqual({ listed: true, resumes: true, season: 2 });
  });

  it('reads a season started by its date with none counted as aired as done, not split', () => {
    expect(
      comingSeasonOf([
        aired(1, 8, 8),
        { aired: 0, episodes: 10, seasonNumber: 2, started: true },
      ]),
    ).toEqual({ listed: false, resumes: false, season: 3 });
  });

  it('is nothing before a season has started', () => {
    expect(comingSeasonOf([season(1, false)])).toBeNull();
  });

  it('agrees with seasonsOutlook: a split season is no renewal', () => {
    expect(
      seasonsOutlook('Returning Series', [
        aired(1, 8, 8),
        aired(2, 4, 8),
        season(3, false),
      ]),
    ).toEqual({ airedSeasons: 2, renewedSeason: null });
  });
});
