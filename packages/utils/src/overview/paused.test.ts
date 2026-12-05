import { describe, expect, it } from 'vitest';
import { DAY, day, ep, facts, NOW, range, state, watched } from './fixtures';
import { buildPaused, needsNextAirDate } from './paused';
import type { ShowInput } from './showState';
import { buildUpNext } from './upNext';

describe('Paused', () => {
  const stale = (overrides: Partial<ShowInput> = {}) =>
    state({
      watched: watched(range(1, 1, 3), NOW - 100 * 86_400_000),
      ...overrides,
    });

  it('lists shows not watched for over 3 months, most recent first', () => {
    const newer = stale({
      facts: facts({ id: 2 }),
      watched: watched(range(1, 1, 3), NOW - 95 * 86_400_000),
    });

    expect(buildPaused([stale(), newer, state()], NOW)).toEqual([
      expect.objectContaining({ lastWatchedCode: 'S01E03', seriesId: 2 }),
      expect.objectContaining({ seriesId: 1 }),
    ]);
  });

  it('leaves out Stopped, and Keep until watched again and stale again', () => {
    const hidden = stale({
      prefs: { paused: 'stop', pausedAt: 1, skipped: [] },
    });
    const kept = stale({
      prefs: { paused: 'keep', pausedAt: NOW - 10 * 86_400_000, skipped: [] },
    });
    const keptThenWatched = stale({
      prefs: { paused: 'keep', pausedAt: NOW - 200 * 86_400_000, skipped: [] },
    });

    expect(buildPaused([hidden], NOW)).toEqual([]);
    expect(buildPaused([kept], NOW)).toEqual([]);
    expect(buildPaused([keptThenWatched], NOW)).toHaveLength(1);
  });

  it('leaves a snooze out until it runs out, then asks again', () => {
    const snoozed = (snoozedUntil: number) =>
      stale({
        prefs: {
          paused: 'snooze',
          pausedAt: NOW - 10 * DAY,
          skipped: [],
          snoozedUntil,
        },
      });
    expect(buildPaused([snoozed(NOW + 1)], NOW)).toEqual([]);
    expect(buildPaused([snoozed(NOW)], NOW)).toHaveLength(1);
  });

  it('takes a snoozed show out of Up next until the snooze runs out', () => {
    const snoozed = (snoozedUntil: number) =>
      state({
        prefs: {
          paused: 'snooze',
          pausedAt: NOW - DAY,
          skipped: [],
          snoozedUntil,
        },
      });
    expect(buildUpNext([snoozed(NOW + 1)])).toEqual([]);
    expect(buildUpNext([snoozed(NOW)])).toHaveLength(1);
  });

  it('counts the 3 months from a new season, not from the last watch before it', () => {
    // Season 1 finished long ago; season 2 came out 10 days ago
    const newSeason = (premiere: string) =>
      state({
        facts: facts({
          lastEpisodeToAir: ep(2, 2, day(-3)),
          seasons: [
            { airDate: '2020-01-01', episodeCount: 8, seasonNumber: 1 },
            { airDate: premiere, episodeCount: 8, seasonNumber: 2 },
          ],
        }),
        watched: watched(range(1, 1, 8), NOW - 200 * 86_400_000),
      });

    expect(buildPaused([newSeason(day(-10))], NOW)).toEqual([]);
    expect(buildPaused([newSeason(day(-120))], NOW)).toHaveLength(1);
  });

  // Mid-season break: S2 E1–E8 watched in July, E9 back after the break
  const afterBreak = (lastEpisode: number) =>
    state({
      facts: facts({
        lastEpisodeToAir: ep(2, lastEpisode, day(-1)),
        seasons: [
          { airDate: '2020-01-01', episodeCount: 8, seasonNumber: 1 },
          { airDate: day(-200), episodeCount: 16, seasonNumber: 2 },
        ],
      }),
      watched: watched([...range(1, 1, 8), ...range(2, 1, 8)], NOW - 130 * DAY),
    });

  it('counts the 3 months from the next episode when it is the latest to air', () => {
    expect(buildPaused([afterBreak(9)], NOW)).toEqual([]);
  });

  it('counts them from the next episode’s air date when it is known', () => {
    // E9 came back 20 days ago, E11 aired yesterday
    const back = afterBreak(11);
    expect(buildPaused([back], NOW, new Map([[1, day(-20)]]))).toEqual([]);
    expect(buildPaused([back], NOW, new Map([[1, day(-100)]]))).toHaveLength(1);
    // Not known (the season couldn't be read): the last watch counts
    expect(buildPaused([back], NOW)).toHaveLength(1);
  });

  it('asks for the next episode’s date only where it can change the answer', () => {
    // Several back after the break, the latest aired yesterday: worth a read
    expect(needsNextAirDate(afterBreak(11), NOW)).toBe(true);
    // The next episode is the latest: its date is in the facts
    expect(needsNextAirDate(afterBreak(9), NOW)).toBe(false);
    // Stopped, or kept since the last watch: never asked about anyway
    const hidden = {
      ...afterBreak(11),
      paused: 'stop',
      pausedAt: NOW,
    } as const;
    expect(needsNextAirDate(hidden, NOW)).toBe(false);
    const kept = { ...afterBreak(11), paused: 'keep', pausedAt: NOW } as const;
    expect(needsNextAirDate(kept, NOW)).toBe(false);
    // Watched recently: not Paused anyway
    expect(needsNextAirDate(state(), NOW)).toBe(false);
    // Nothing aired in 3 months: no next episode can be recent
    const quiet = state({
      facts: facts({ lastEpisodeToAir: ep(2, 8, day(-100)) }),
      watched: watched(range(1, 1, 3), NOW - 200 * DAY),
    });
    expect(needsNextAirDate(quiet, NOW)).toBe(false);
  });

  it('ignores a special watched since: it says nothing about the show', () => {
    const special = stale({
      watched: [
        ...watched(range(1, 1, 3), NOW - 100 * DAY),
        { episodeNumber: 1, seasonNumber: 0, watchedAt: NOW - DAY },
      ],
    });

    expect(buildPaused([special], NOW)).toEqual([
      expect.objectContaining({
        lastWatchedAt: NOW - 100 * DAY,
        lastWatchedCode: 'S01E03',
      }),
    ]);
  });

  it('ignores undated watches for the last date', () => {
    const undated = stale({
      watched: [
        ...watched(range(1, 1, 3), NOW - 100 * 86_400_000),
        {
          dateUnknown: true,
          episodeNumber: 9,
          seasonNumber: 1,
          watchedAt: NOW,
        },
      ],
    });

    expect(buildPaused([undated], NOW)).toHaveLength(1);
  });
});
