import { describe, expect, it } from 'vitest';

import {
  episodeTotal,
  isCountedSeason,
  isPlaceholderSeason,
} from './placeholder';

// Dept. Q (TMDB 245703): S1 out, S2 renewed with one undated TBA episode
const deptQ = [
  { airDate: '2025-05-29', aired: 9, episodes: 9, seasonNumber: 1 },
  { airDate: '', aired: 0, episodes: 1, seasonNumber: 2 },
];

describe('isPlaceholderSeason', () => {
  it('is a regular season with nothing aired and no date', () => {
    expect(isPlaceholderSeason(deptQ[1]!)).toBe(true);
  });

  it('is not a season with a dated premiere still to come', () => {
    expect(
      isPlaceholderSeason({ airDate: '2027-03-01', aired: 0, seasonNumber: 2 }),
    ).toBe(false);
  });

  it('is not an undated season one of whose episodes has a date', () => {
    expect(
      isPlaceholderSeason({
        airDate: null,
        aired: 0,
        hasDatedEpisode: true,
        seasonNumber: 2,
      }),
    ).toBe(false);
  });

  it('is not a season that has aired, dated or not', () => {
    expect(
      isPlaceholderSeason({ airDate: '', aired: 3, seasonNumber: 2 }),
    ).toBe(false);
  });

  it('never calls the specials a placeholder (they count nowhere anyway)', () => {
    expect(
      isPlaceholderSeason({ airDate: '', aired: 0, seasonNumber: 0 }),
    ).toBe(false);
  });
});

type Listed = Parameters<typeof isPlaceholderSeason>[0] &
  Readonly<{ episodes: number }>;

/** As every caller totals: each season judged by the rule */
const totalOf = (seasons: ReadonlyArray<Listed>) =>
  episodeTotal(
    seasons.map((season) => ({
      ...season,
      placeholder: isPlaceholderSeason(season),
    })),
  );

describe('episodeTotal', () => {
  it('leaves a placeholder season out: Dept. Q has 9 episodes, not 10', () => {
    expect(totalOf(deptQ)).toBe(9);
  });

  it('counts a season that has not started but has a dated premiere', () => {
    expect(
      totalOf([
        deptQ[0]!,
        { airDate: '2027-03-01', aired: 0, episodes: 8, seasonNumber: 2 },
      ]),
    ).toBe(17);
  });

  it('counts an airing season in full, announced episodes included', () => {
    expect(
      totalOf([
        deptQ[0]!,
        { airDate: '2026-11-01', aired: 3, episodes: 8, seasonNumber: 2 },
      ]),
    ).toBe(17);
  });

  it('counts the aired episodes when TMDB lists fewer than have aired', () => {
    expect(
      totalOf([
        { airDate: '2026-01-01', aired: 11, episodes: 10, seasonNumber: 1 },
      ]),
    ).toBe(11);
  });

  it('never counts the specials', () => {
    expect(
      totalOf([
        { airDate: '2020-01-01', aired: 4, episodes: 4, seasonNumber: 0 },
        deptQ[0]!,
      ]),
    ).toBe(9);
  });

  it('is 0 for a show whose only season is a placeholder', () => {
    expect(totalOf([{ ...deptQ[1]!, seasonNumber: 1 }])).toBe(0);
  });
});

describe('isCountedSeason', () => {
  it('counts the regular seasons the rule keeps: Dept. Q has 1', () => {
    const seasons = [
      { placeholder: false, seasonNumber: 0 },
      { placeholder: false, seasonNumber: 1 },
      { placeholder: true, seasonNumber: 2 },
    ];
    expect(seasons.filter(isCountedSeason)).toEqual([
      { placeholder: false, seasonNumber: 1 },
    ]);
  });
});
