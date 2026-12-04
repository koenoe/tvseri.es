import { describe, expect, it } from 'vitest';

import { culminationOf } from './culmination';
import type { SeriesBase } from './types';

const record = { runtime: 45, watchedAt: 1 };

const S1 = { airedEpisodeCount: 9, episodeCount: 9, seasonNumber: 1 };

/** Nine episodes out; `over` when it has ended (`isOver`) */
const series = (
  watchedCount: number,
  over: boolean,
  seasons: SeriesBase['seasons'] = [S1],
): SeriesBase => ({
  over,
  prefs: null,
  seasons,
  seriesId: 245703,
  skipped: [],
  status: null,
  watched: Object.fromEntries(
    Array.from({ length: watchedCount }, (_, index) => [
      `S01E0${index + 1}`,
      record,
    ]),
  ),
});

/** Dept. Q: S1's 9 out, S2 renewed as a placeholder (one undated TBA) */
const deptQ = (watchedCount: number) =>
  series(watchedCount, false, [
    S1,
    {
      airedEpisodeCount: 0,
      episodeCount: 1,
      placeholder: true,
      seasonNumber: 2,
    },
  ]);

describe('culminationOf: the finish plays only for a series that is over', () => {
  it('completes S1 but plays no finish while a renewed season is listed', () => {
    expect(culminationOf(deptQ(8), deptQ(9))).toEqual({
      finished: false,
      seasons: [1],
      seriesId: 245703,
    });
  });

  it('plays no finish on a returning series with nothing announced: up to date', () => {
    expect(culminationOf(series(8, false), series(9, false))).toEqual({
      finished: false,
      seasons: [1],
      seriesId: 245703,
    });
  });

  it('plays the finish on a series that has ended', () => {
    expect(culminationOf(series(8, true), series(9, true))).toEqual({
      finished: true,
      seasons: [1],
      seriesId: 245703,
    });
  });
});
