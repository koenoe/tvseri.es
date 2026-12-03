import { describe, expect, it } from 'vitest';

import { isStopped, stoppedAtOf, stoppedSeason } from './stopped';

const DEC = Date.UTC(2026, 11, 3);
const JUN = Date.UTC(2025, 5, 14);

describe('isStopped', () => {
  it('is a stop, and a hide stored before Stopped existed', () => {
    expect(isStopped({ paused: 'stop' })).toBe(true);
    expect(isStopped({ paused: 'hide' })).toBe(true);
  });

  it('is no answer, Keep, or no prefs at all', () => {
    expect(isStopped({ paused: null })).toBe(false);
    expect(isStopped({ paused: 'keep' })).toBe(false);
    expect(isStopped({})).toBe(false);
    expect(isStopped(undefined)).toBe(false);
  });
});

describe('stoppedAtOf', () => {
  it('is the recorded place while stopped', () => {
    const stoppedAt = { at: DEC, code: 'S03E02' };
    expect(
      stoppedAtOf(
        { paused: 'stop', pausedAt: DEC, stoppedAt },
        { episodeNumber: 9, seasonNumber: 4, watchedAt: JUN },
      ),
    ).toEqual(stoppedAt);
  });

  it('takes a migrated hide’s place and month from its last watch', () => {
    expect(
      stoppedAtOf(
        { paused: 'hide', pausedAt: DEC, stoppedAt: null },
        { episodeNumber: 3, seasonNumber: 1, watchedAt: JUN },
      ),
    ).toEqual({ at: JUN, code: 'S01E03' });
  });

  it('dates an undated last watch by when it was stopped', () => {
    expect(
      stoppedAtOf(
        { paused: 'hide', pausedAt: DEC },
        { episodeNumber: 3, seasonNumber: 1, watchedAt: null },
      ),
    ).toEqual({ at: DEC, code: 'S01E03' });
  });

  it('is null when not stopped, even with a place kept from an earlier stop', () => {
    expect(
      stoppedAtOf(
        {
          paused: 'keep',
          pausedAt: DEC,
          stoppedAt: { at: DEC, code: 'S03E02' },
        },
        null,
      ),
    ).toBeNull();
  });

  it('is null for a stop with nothing regular watched', () => {
    expect(stoppedAtOf({ paused: 'hide', pausedAt: DEC }, null)).toBeNull();
  });
});

describe('stoppedSeason', () => {
  const seasons = [
    { episodeCount: 8, seasonNumber: 1 },
    { episodeCount: 10, seasonNumber: 2 },
  ];

  it('is after the season at its last episode', () => {
    expect(stoppedSeason('S01E08', seasons)).toEqual({
      after: true,
      season: 1,
    });
  });

  it('is in the season mid-way', () => {
    expect(stoppedSeason('S02E03', seasons)).toEqual({
      after: false,
      season: 2,
    });
  });

  it('counts from a season’s own first episode number', () => {
    const numbered = [
      { episodeCount: 6, firstEpisodeNumber: 9, seasonNumber: 2 },
    ];
    expect(stoppedSeason('S02E14', numbered)).toEqual({
      after: true,
      season: 2,
    });
    expect(stoppedSeason('S02E13', numbered)).toEqual({
      after: false,
      season: 2,
    });
  });

  it('is in the season when its episode count is unknown', () => {
    expect(stoppedSeason('S03E01', seasons)).toEqual({
      after: false,
      season: 3,
    });
  });
});
