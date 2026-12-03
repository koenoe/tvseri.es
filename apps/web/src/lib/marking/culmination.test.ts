import { describe, expect, it } from 'vitest';

import { culminationOf } from './culmination';
import type { SeriesBase } from './types';

const record = { runtime: 45, watchedAt: 1 };

/** Dept. Q: S1's 9 out, S2 renewed as a placeholder (one undated TBA) */
const deptQ = (watchedCount: number): SeriesBase => ({
  prefs: null,
  seasons: [
    { airedEpisodeCount: 9, episodeCount: 9, seasonNumber: 1 },
    {
      airedEpisodeCount: 0,
      episodeCount: 1,
      placeholder: true,
      seasonNumber: 2,
    },
  ],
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

describe('culminationOf: a placeholder season', () => {
  // The one place it still counts: TMDB listing a next season means more is
  // coming, so the show reads up to date (as the server has it), not finished
  it('completes S1 but plays no finish while a renewed season is listed', () => {
    expect(culminationOf(deptQ(8), deptQ(9))).toEqual({
      finished: false,
      seasons: [1],
      seriesId: 245703,
    });
  });
});
