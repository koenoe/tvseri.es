import type {
  StatsDaily,
  StatsSummary,
  StatsWeeklyItem,
  StatsYears,
} from '@tvseri.es/schemas';
import { describe, expect, it } from 'vitest';

import { request } from './request';
import { seedUser, USER_ID } from './seed';
import { seedStatsWatched } from './statsWatched';

/**
 * Every count on the Stats page and its sidebar counts the same days: the
 * user's local days (their country's zone), in the local year. A New York
 * user here, so neither UTC nor this machine's zone gives the same answer.
 */

const json = async <T>(path: string): Promise<T> => {
  const response = await request(`/user/${USER_ID}/stats/${path}`);
  expect(response.status).toBe(200);
  return (await response.json()) as T;
};

describe('one day, one year, in the user’s zone', () => {
  it('gives the Longest streak tile the run of days the chart brackets', async () => {
    seedUser({ country: 'US' });
    seedStatsWatched([
      // 08:00 on Mon 10 March in New York
      { at: '2025-03-10T12:00:00Z', episode: 1, seriesId: 1 },
      // 21:00 on Tue 11 March in New York: already the 12th in UTC
      { at: '2025-03-12T01:00:00Z', episode: 2, seriesId: 1 },
      // 08:00 on Wed 12 March in New York
      { at: '2025-03-12T12:00:00Z', episode: 3, seriesId: 1 },
    ]);

    const daily = await json<StatsDaily>('2025/daily');
    const summary = await json<StatsSummary>('2025/summary');

    expect(daily.longestStreak).toEqual({
      days: 3,
      from: '2025-03-10',
      to: '2025-03-12',
    });
    expect(summary.current.longestStreak).toBe(3);
  });

  it('counts a year’s episodes once, the same in the years list, the tiles, the heatmap and the weeks', async () => {
    seedUser({ country: 'US' });
    seedStatsWatched([
      { at: '2025-06-01T20:00:00Z', episode: 1, seriesId: 1 },
      // 22:00 on New Year’s Eve in New York: 2025 there, 2026 in UTC
      { at: '2026-01-01T03:00:00Z', episode: 2, seriesId: 1 },
      // a special and an "I don't remember" never count
      { at: '2025-07-01T20:00:00Z', episode: 1, season: 0, seriesId: 1 },
      {
        at: '2025-08-01T20:00:00Z',
        dateUnknown: true,
        episode: 3,
        seriesId: 1,
      },
    ]);

    const years = await json<StatsYears>('years');
    const summary2025 = await json<StatsSummary>('2025/summary');
    const summary2026 = await json<StatsSummary>('2026/summary');
    const daily = await json<StatsDaily>('2025/daily');
    const weekly = await json<StatsWeeklyItem[]>('2025/weekly');

    const sum = (values: ReadonlyArray<number>) =>
      values.reduce((total, value) => total + value, 0);
    expect({
      daily: sum(daily.days.map((day) => day.episodes)),
      summary: summary2025.current.episodeCount,
      weekly: sum(weekly.map((week) => week.episodes)),
      years: years.years.find((row) => row.year === 2025)?.episodes,
    }).toEqual({ daily: 2, summary: 2, weekly: 2, years: 2 });
    expect(years.years.map((row) => row.year)).toEqual([2025]);
    expect(summary2026.current.episodeCount).toBe(0);
    expect(summary2026.previous.episodeCount).toBe(2);
  });

  it('puts a late-Sunday watch in the week the heatmap puts it in', async () => {
    seedUser({ country: 'US' });
    // 22:00 on Sun 9 March in New York: Monday the 10th in UTC
    seedStatsWatched([{ at: '2025-03-10T02:00:00Z', seriesId: 1 }]);

    const daily = await json<StatsDaily>('2025/daily');
    const weekly = await json<StatsWeeklyItem[]>('2025/weekly');

    expect(daily.busiestWeek).toMatchObject({ from: '2025-03-03' });
    // ISO week 10 (3–9 March) is the chart's tenth bar
    expect(weekly.findIndex((week) => week.episodes > 0)).toBe(9);
  });
});
