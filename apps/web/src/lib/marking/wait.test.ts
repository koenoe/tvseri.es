import { describe, expect, it } from 'vitest';

import type { SeriesBase } from './types';
import { setAsideByWait } from './wait';

const BINGE = { count: 10, date: '2026-12-18', season: 2 };
const WAIT = { at: 1, season: 2, until: '2026-12-18' };

const view = (overrides: Partial<SeriesBase> = {}): SeriesBase => ({
  binge: BINGE,
  prefs: {
    firstTrackingAnsweredAt: null,
    neverAskBefore: false,
    waitSeason: WAIT,
  },
  seasons: [
    { airedEpisodeCount: 2, episodeCount: 2, seasonNumber: 1 },
    { airedEpisodeCount: 3, episodeCount: 10, seasonNumber: 2 },
  ],
  seriesId: 1,
  skipped: [],
  status: null,
  watched: {
    S01E01: { runtime: 30, watchedAt: 1 },
    S01E02: { runtime: 30, watchedAt: 1 },
  },
  ...overrides,
});

describe('setAsideByWait: a wait takes the show out of the "watch this now" lanes', () => {
  it('while its next episode is in the held season', () => {
    expect(setAsideByWait(view())).toBe(true);
  });

  it('not while the viewer still watches an earlier season', () => {
    expect(setAsideByWait(view({ watched: {} }))).toBe(false);
  });

  it('not without a wait, or once the season has no binge left (all out)', () => {
    const prefs = { firstTrackingAnsweredAt: null, neverAskBefore: false };
    expect(setAsideByWait(view({ prefs }))).toBe(false);
    expect(setAsideByWait(view({ binge: null }))).toBe(false);
    expect(setAsideByWait(undefined)).toBe(false);
  });
});
