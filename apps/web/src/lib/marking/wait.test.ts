import { describe, expect, it } from 'vitest';

import type { SeriesBase } from './types';
import { setAsideByWait, waitEndedBy, waitRestoredBy } from './wait';

const BINGE = { count: 10, date: '2026-12-18', season: 2 };
const WAIT = { at: 1, season: 2, until: '2026-12-18' };
const PREFS = { firstTrackingAnsweredAt: null, neverAskBefore: false };

const view = (overrides: Partial<SeriesBase> = {}): SeriesBase => ({
  over: false,
  prefs: { ...PREFS, waitSeason: WAIT },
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
    expect(setAsideByWait(view(), BINGE)).toBe(true);
  });

  it('not while the viewer still watches an earlier season', () => {
    expect(setAsideByWait(view({ watched: {} }), BINGE)).toBe(false);
  });

  it('not without a wait, with the binge unknown, or once there is none (all out)', () => {
    expect(setAsideByWait(view({ prefs: PREFS }), BINGE)).toBe(false);
    expect(setAsideByWait(view(), undefined)).toBe(false);
    expect(setAsideByWait(view(), null)).toBe(false);
    expect(setAsideByWait(undefined, BINGE)).toBe(false);
  });
});

describe('waitEndedBy and waitRestoredBy', () => {
  const mark = (code: string, watchedAt = 5) =>
    ({ kind: 'mark', records: { [code]: { runtime: 0, watchedAt } } }) as const;

  it('a new watch of the season ends the wait; another season’s, or an older one, doesn’t', () => {
    expect(waitEndedBy(view(), [mark('S02E04')])).toEqual({
      kind: 'prefs',
      patch: { waitSeason: null },
    });
    expect(waitEndedBy(view(), [mark('S01E01')])).toBeNull();
    expect(waitEndedBy(view(), [mark('S02E04', 0)])).toBeNull();
  });

  it('Undo of the mark that ended it puts it back', () => {
    const ended = view({ prefs: { ...PREFS, waitSeason: null } });
    expect(waitRestoredBy(view(), ended)).toEqual({
      kind: 'prefs',
      patch: { waitSeason: WAIT },
    });
    expect(waitRestoredBy(view(), view())).toBeNull();
  });
});
