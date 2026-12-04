import type { TmdbTvSeries } from '@tvseri.es/schemas';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { normalizeTvSeries } from './helpers';

const season = (seasonNumber: number, airDate: string, episodes = 12) => ({
  air_date: airDate,
  episode_count: episodes,
  id: seasonNumber,
  name: `Season ${seasonNumber}`,
  overview: '',
  season_number: seasonNumber,
});

const episode = (
  seasonNumber: number,
  episodeNumber: number,
  airDate: string,
) => ({
  air_date: airDate,
  episode_number: episodeNumber,
  id: seasonNumber * 100 + episodeNumber,
  name: 'Episode',
  season_number: seasonNumber,
});

/** An ended show: specials, then three seasons of 12 */
const show = (overrides: Record<string, unknown>) =>
  ({
    first_air_date: '2013-09-12',
    id: 1,
    last_air_date: '2022-04-03',
    name: 'Show',
    seasons: [
      season(0, '2014-01-01', 4),
      season(1, '2013-09-12'),
      season(2, '2014-10-02'),
      season(3, '2016-05-05'),
    ],
    status: 'Ended',
    ...overrides,
  }) as unknown as TmdbTvSeries;

// What the watched stream and the nightly job finish a show by
// Every fixture is dated against this day; the real clock would let a next
// episode turn aired as the calendar passes it
beforeEach(() => {
  vi.useFakeTimers({ now: Date.parse('2026-11-13'), toFake: ['Date'] });
});

afterEach(() => {
  vi.useRealTimers();
});

describe('normalizeTvSeries: the aired count of an ended show', () => {
  it('counts every regular episode when TMDB’s last aired episode is right', () => {
    const series = normalizeTvSeries(
      show({ last_episode_to_air: episode(3, 12, '2016-07-21') }),
    );
    expect(series.numberOfAiredEpisodes).toBe(36);
  });

  it('is not undercounted by a special as the last aired episode', () => {
    const series = normalizeTvSeries(
      show({ last_episode_to_air: episode(0, 4, '2025-12-01') }),
    );
    expect(series.numberOfAiredEpisodes).toBe(36);
  });

  it('is not undercounted by a last aired episode in an early season', () => {
    const series = normalizeTvSeries(
      show({ last_episode_to_air: episode(2, 12, '2023-01-01') }),
    );
    expect(series.numberOfAiredEpisodes).toBe(36);
  });

  it('is not undercounted without a last aired episode', () => {
    const series = normalizeTvSeries(show({ last_episode_to_air: null }));
    expect(series.numberOfAiredEpisodes).toBe(36);
  });
});

describe('normalizeTvSeries: specials beside the shared aired rule', () => {
  it('a special as the last aired episode keeps the regular count and counts the specials', () => {
    const series = normalizeTvSeries(
      show({ last_episode_to_air: episode(0, 4, '2025-12-01') }),
    );
    expect(series.seasons?.map((s) => s.numberOfAiredEpisodes)).toEqual([
      12, 12, 12,
    ]);
    expect(series.specials?.numberOfAiredEpisodes).toBe(4);
  });

  it('a returning show mid-season whose last aired episode is a special: the season counts up to its next episode', () => {
    const series = normalizeTvSeries(
      show({
        last_episode_to_air: episode(0, 3, '2026-11-01'),
        next_episode_to_air: episode(3, 6, '2026-11-20'),
        seasons: [
          season(0, '2014-01-01', 4),
          season(1, '2013-09-12'),
          season(2, '2014-10-02'),
          season(3, '2026-10-01'),
        ],
        status: 'Returning Series',
      }),
    );
    expect(series.seasons?.map((s) => s.numberOfAiredEpisodes)).toEqual([
      12, 12, 5,
    ]);
    expect(series.numberOfAiredEpisodes).toBe(29);
  });

  it('specials before the next one to air are the aired ones', () => {
    const series = normalizeTvSeries(
      show({
        last_episode_to_air: episode(3, 12, '2016-07-21'),
        next_episode_to_air: episode(0, 3, '2026-12-24'),
        status: 'Returning Series',
      }),
    );
    expect(series.specials?.numberOfAiredEpisodes).toBe(2);
    expect(series.numberOfAiredEpisodes).toBe(36);
  });
});

// Naruto Shippuden: S1 = E1…E32, S2 = E33…E53, S3 = E54…E71
describe('normalizeTvSeries: episodes numbered on across seasons', () => {
  const naruto = (overrides: Record<string, unknown>) =>
    show({
      seasons: [
        season(0, '2008-01-01', 2),
        season(1, '2007-02-15', 32),
        season(2, '2007-10-04', 21),
        season(3, '2026-10-01', 18),
      ],
      status: 'Returning Series',
      ...overrides,
    });

  it('gives each regular season its first episode number, only where it is not 1', () => {
    const series = normalizeTvSeries(
      naruto({ last_episode_to_air: episode(3, 58, '2026-11-01') }),
    );
    expect(series.seasons?.map((s) => s.firstEpisodeNumber)).toEqual([
      undefined,
      33,
      54,
    ]);
    expect(series.specials?.firstEpisodeNumber).toBeUndefined();
    // a show numbered per season goes without the field
    const perSeason = normalizeTvSeries(
      show({ last_episode_to_air: episode(3, 12, '2016-07-21') }),
    );
    expect(perSeason.seasons?.every((s) => !('firstEpisodeNumber' in s))).toBe(
      true,
    );
  });

  it('counts the current season from its first episode number', () => {
    const series = normalizeTvSeries(
      naruto({
        last_episode_to_air: episode(3, 58, '2026-11-01'),
        next_episode_to_air: episode(3, 59, '2026-11-20'),
      }),
    );
    expect(series.seasons?.map((s) => s.numberOfAiredEpisodes)).toEqual([
      32, 21, 5,
    ]);
    expect(series.numberOfAiredEpisodes).toBe(58);
  });
});

describe('normalizeTvSeries: the episode and season counts', () => {
  // Dept. Q: S1's 9 out, S2 renewed with one undated TBA episode, so TMDB's
  // number_of_episodes says 10
  const deptQ = (s2: Record<string, unknown> = {}) =>
    show({
      last_episode_to_air: episode(1, 9, '2025-05-29'),
      number_of_episodes: 10,
      number_of_seasons: 2,
      seasons: [
        season(1, '2025-05-29', 9),
        { ...season(2, '', 1), air_date: null, ...s2 },
      ],
      status: 'Returning Series',
    });

  it('leaves a placeholder season out of both counts but lists it', () => {
    const series = normalizeTvSeries(deptQ());
    expect(series.numberOfEpisodes).toBe(9);
    expect(series.numberOfSeasons).toBe(1);
    expect(series.seasons?.map((item) => item.seasonNumber)).toEqual([1, 2]);
  });

  it('flags the placeholder season for every client, and no other', () => {
    const series = normalizeTvSeries(deptQ());
    expect(
      series.seasons?.map(({ placeholder, seasonNumber }) => ({
        placeholder,
        seasonNumber,
      })),
    ).toEqual([
      { placeholder: undefined, seasonNumber: 1 },
      { placeholder: true, seasonNumber: 2 },
    ]);
  });

  it('never flags an undated season whose next episode is dated', () => {
    const series = normalizeTvSeries({
      ...deptQ(),
      next_episode_to_air: episode(2, 1, '2027-03-01'),
    } as TmdbTvSeries);
    expect(series.seasons?.[1]).not.toHaveProperty('placeholder');
  });

  it('leaves a renewed season with a dated premiere out of both counts until it starts', () => {
    const series = normalizeTvSeries({
      ...deptQ({ air_date: '2027-03-01', episode_count: 8 }),
      next_episode_to_air: episode(2, 1, '2027-03-01'),
    } as TmdbTvSeries);
    expect(series.numberOfEpisodes).toBe(9);
    expect(series.numberOfSeasons).toBe(1);
  });

  it('counts a season in full once its first episode has aired', () => {
    const series = normalizeTvSeries({
      ...deptQ({ air_date: '2026-11-01', episode_count: 8 }),
      last_episode_to_air: episode(2, 2, '2026-11-08'),
      next_episode_to_air: episode(2, 3, '2026-11-15'),
    } as TmdbTvSeries);
    expect(series.numberOfEpisodes).toBe(17);
    expect(series.numberOfSeasons).toBe(2);
  });

  it('counts the listed season of a show that has not premiered', () => {
    const series = normalizeTvSeries(
      show({
        first_air_date: '2027-03-01',
        last_episode_to_air: null,
        next_episode_to_air: episode(1, 1, '2027-03-01'),
        seasons: [season(1, '2027-03-01', 8)],
        status: 'Returning Series',
      }),
    );
    expect([series.numberOfEpisodes, series.numberOfSeasons]).toEqual([8, 1]);
  });

  it('counts nothing of an ended show TMDB has no dates or aired episode for', () => {
    // The rule holds whatever the status: an undated season with nothing
    // aired is no content yet (a cancelled renewal's leftover too)
    const series = normalizeTvSeries(
      show({
        last_episode_to_air: null,
        seasons: [
          { ...season(1, '', 8), air_date: null },
          { ...season(2, '', 8), air_date: null },
        ],
      }),
    );
    expect([series.numberOfEpisodes, series.numberOfSeasons]).toEqual([0, 0]);
  });

  it('keeps TMDB’s counts for a list item without seasons', () => {
    const series = normalizeTvSeries({
      ...deptQ(),
      seasons: undefined,
    } as unknown as TmdbTvSeries);
    expect(series.numberOfEpisodes).toBe(10);
    expect(series.numberOfSeasons).toBe(2);
  });
});
