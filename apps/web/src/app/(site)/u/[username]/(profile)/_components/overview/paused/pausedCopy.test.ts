import { describe, expect, it } from 'vitest';

import type { SeriesBase } from '@/lib/marking/types';
import { lastWatchedLine, pausedEmptyLine, watchedSince } from './pausedCopy';

const NOW = Date.UTC(2026, 10, 12, 15);

describe('Paused copy', () => {
  it('words the last watched day', () => {
    expect(lastWatchedLine({ lastWatchedAt: Date.UTC(2026, 7, 2) }, NOW)).toBe(
      'Last watched Aug 2',
    );
    expect(lastWatchedLine({ lastWatchedAt: Date.UTC(2025, 5, 1) }, NOW)).toBe(
      'Last watched Jun 1, 2025',
    );
  });
});

describe('pausedEmptyLine', () => {
  it('says what fills the lane before anything is watched, and that nothing has stalled after', () => {
    expect(pausedEmptyLine(true)).toBe(
      'Series you haven’t touched in 3 months.',
    );
    expect(pausedEmptyLine(false)).toBe(
      'No series in progress has gone 3 months without a watch.',
    );
  });
});

describe('watchedSince', () => {
  const LAST = Date.UTC(2026, 6, 1);
  const view = (watched: SeriesBase['watched']): SeriesBase => ({
    over: false,
    prefs: null,
    seasons: [{ airedEpisodeCount: 8, episodeCount: 8, seasonNumber: 1 }],
    seriesId: 1,
    skipped: [],
    status: null,
    watched,
  });

  it('is false while the show is not seeded or has no newer watch', () => {
    expect(watchedSince(undefined, LAST)).toBe(false);
    expect(
      watchedSince(view({ S01E02: { runtime: 40, watchedAt: LAST } }), LAST),
    ).toBe(false);
    // an undated watch has no day to be newer by
    expect(
      watchedSince(
        view({ S01E03: { dateUnknown: true, runtime: 40, watchedAt: NOW } }),
        LAST,
      ),
    ).toBe(false);
  });

  it('is true once a regular episode was watched after it paused', () => {
    expect(
      watchedSince(view({ S01E03: { runtime: 40, watchedAt: NOW } }), LAST),
    ).toBe(true);
    // a special never counts
    expect(
      watchedSince(view({ S00E01: { runtime: 40, watchedAt: NOW } }), LAST),
    ).toBe(false);
  });
});
