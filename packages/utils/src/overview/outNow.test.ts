import { describe, expect, it } from 'vitest';

import { buildAlmostDone } from './almostDone';
import { buildCatchingUp } from './catchingUp';
import { DAY, day, ep, facts, NOW, range, state, watched } from './fixtures';
import { buildOutNow } from './outNow';

describe('Out now, Season complete, Catching up', () => {
  it('leaves a show in Almost done out of Catching up', () => {
    // Two to go in S1, all of S2 still to come: ten waiting in all
    const both = state({
      facts: facts({
        lastEpisodeToAir: ep(2, 8, '2021-03-01'),
        status: 'Ended',
      }),
      watched: watched(range(1, 1, 6)),
    });

    expect(buildAlmostDone([both]).items).toHaveLength(1);
    expect(buildCatchingUp([both], NOW)).toEqual([]);
  });

  it('has a row for the latest episode while one or two are waiting', () => {
    const rows = buildOutNow(
      [state({ watched: watched([...range(1, 1, 8), ...range(2, 1, 7)]) })],
      NOW,
    );

    expect(rows).toEqual([
      expect.objectContaining({
        airDate: day(-1),
        code: 'S02E08',
        kind: 'episode',
        runtimeMinutes: 50,
      }),
    ]);
  });

  it('only names the latest regular episode to air, never an older one TMDB is stuck on', () => {
    // TMDB's latest says S1 E8 yesterday, but S2 has aired in full since
    const stuck = state({
      facts: facts({ lastEpisodeToAir: ep(1, 8, day(-1)), status: 'Ended' }),
      watched: watched([...range(1, 1, 7), ...range(2, 1, 8)]),
    });
    expect(buildOutNow([stuck], NOW)).toEqual([]);
  });

  it('has no row for an episode that aired more than 14 days ago', () => {
    // An ended show, stopped two episodes before its end years ago
    const old = state({
      facts: facts({
        lastEpisodeToAir: ep(2, 8, '2019-06-01'),
        status: 'Ended',
      }),
      watched: watched([...range(1, 1, 8), ...range(2, 1, 6)]),
    });
    const recent = state({
      facts: facts({ lastEpisodeToAir: ep(2, 8, day(-13)) }),
      watched: watched([...range(1, 1, 8), ...range(2, 1, 7)]),
    });
    const older = state({
      facts: facts({ lastEpisodeToAir: ep(2, 8, day(-15)) }),
      watched: watched([...range(1, 1, 8), ...range(2, 1, 7)]),
    });

    expect(buildOutNow([old], NOW)).toEqual([]);
    expect(buildOutNow([recent], NOW)).toHaveLength(1);
    expect(buildOutNow([older], NOW)).toEqual([]);
  });

  it('leaves a snoozed series out, an episode row and a Season complete row alike, until the snooze runs out', () => {
    const snoozed = (
      snoozedUntil: number,
      list: ReadonlyArray<readonly [number, number]>,
    ) =>
      state({
        prefs: {
          paused: 'snooze',
          pausedAt: NOW - DAY,
          skipped: [],
          snoozedUntil,
        },
        watched: watched(list),
      });
    const oneBehind = [...range(1, 1, 8), ...range(2, 1, 7)];
    const seasonBehind = range(1, 1, 8);

    expect(buildOutNow([snoozed(NOW + 1, oneBehind)], NOW)).toEqual([]);
    expect(buildOutNow([snoozed(NOW + 1, seasonBehind)], NOW)).toEqual([]);
    expect(buildOutNow([snoozed(NOW, oneBehind)], NOW)).toHaveLength(1);
    expect(buildOutNow([snoozed(NOW, seasonBehind)], NOW)).toHaveLength(1);
  });

  it('has nothing when the latest episode is watched', () => {
    expect(
      buildOutNow(
        [state({ watched: watched([...range(1, 1, 8), ...range(2, 1, 8)]) })],
        NOW,
      ),
    ).toEqual([]);
  });

  it('turns into a Season complete row when a season finished airing 14 days ago or less with 3+ unwatched', () => {
    const fresh = state({ watched: watched(range(1, 1, 8)) });

    expect(buildOutNow([fresh], NOW)).toEqual([
      expect.objectContaining({
        episodes: 8,
        kind: 'season-complete',
        runtimeMinutes: 400,
        season: 2,
      }),
    ]);
    expect(buildCatchingUp([fresh], NOW)).toEqual([]);
  });

  it('becomes Catching up after 14 days', () => {
    const stale = state({
      facts: facts({ lastEpisodeToAir: ep(2, 8, day(-15)) }),
      watched: watched(range(1, 1, 8)),
    });

    expect(buildOutNow([stale], NOW)).toEqual([]);
    expect(buildCatchingUp([stale], NOW)[0]).toMatchObject({
      episodes: [
        'S02E01',
        'S02E02',
        'S02E03',
        'S02E04',
        'S02E05',
        'S02E06',
        'S02E07',
        'S02E08',
      ],
      nextUp: 'S02E01',
      runtimeMinutes: 400,
      waiting: 8,
    });
  });

  it('needs 3 waiting episodes to catch up', () => {
    const two = state({
      watched: watched([...range(1, 1, 8), ...range(2, 1, 6)]),
    });

    expect(buildCatchingUp([two], NOW)).toEqual([]);
  });

  it('adds the premiere runway when the next season has a date within 30 days', () => {
    const lagging = state({
      facts: facts({
        lastEpisodeToAir: { ...ep(2, 8, day(-30)), episodeType: 'finale' },
        nextEpisodeToAir: ep(3, 1, day(6)),
      }),
      watched: watched([...range(1, 1, 8), ...range(2, 1, 4)]),
    });

    expect(buildCatchingUp([lagging], NOW)[0]?.runway).toEqual({
      date: day(6),
      daysToGo: 6,
      season: 3,
      state: 'upcoming',
    });
  });

  it('says the season is out when it premiered while episodes still wait', () => {
    const missed = state({
      facts: facts({
        lastEpisodeToAir: ep(3, 1, day(-3)),
        seasons: [
          { airDate: '2020-01-01', episodeCount: 8, seasonNumber: 1 },
          { airDate: '2021-01-01', episodeCount: 8, seasonNumber: 2 },
          { airDate: day(-3), episodeCount: 8, seasonNumber: 3 },
        ],
      }),
      watched: watched([...range(1, 1, 8), ...range(2, 1, 4)]),
    });

    expect(buildCatchingUp([missed], NOW)[0]?.runway).toEqual({
      date: day(-3),
      daysToGo: 0,
      season: 3,
      state: 'out',
    });
  });

  it('has no runway without a date', () => {
    const none = state({
      facts: facts({ lastEpisodeToAir: ep(2, 8, day(-20)) }),
      watched: watched(range(1, 1, 8).concat(range(2, 1, 2))),
    });

    expect(buildCatchingUp([none], NOW)[0]?.runway).toBeNull();
  });
});
