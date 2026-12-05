import type { SeriesFacts } from '@tvseri.es/schemas';
import { describe, expect, it } from 'vitest';
import { buildAlmostDone } from './almostDone';
import { buildCatchingUp } from './catchingUp';
import { buildComingUp } from './comingUp';
import { day, ep, facts, NOW, range, state, watched } from './fixtures';
import { buildOutNow } from './outNow';
import type { ShowInput } from './showState';
import { buildUpNext } from './upNext';

describe('Time left (the show page’s rule: each episode’s own runtime)', () => {
  // Season 2's lengths vary; the show-level runtime (55) fits none of them
  const RUNTIMES = {
    1: [50, 50, 50, 50, 50, 50, 50, 50],
    2: [40, 34, 38, 36, 35, 33, 37, 52],
  };
  const varied = (overrides: Partial<ShowInput> = {}) =>
    state({
      facts: facts({ episodeRuntime: 55 }),
      runtimes: RUNTIMES,
      ...overrides,
    });

  it('sums the remaining episodes of the season, never runtime × count', () => {
    const [item] = buildUpNext([varied()]);

    // E6–E8: 33 + 37 + 52, where 3 × 55 would say 165
    expect(item).toMatchObject({
      runtime: 33,
      timeLeftMinutes: 122,
      toWatch: 3,
    });
    expect(item?.seasonRuntimes).toEqual([40, 34, 38, 36, 35, 33, 37, 52]);
  });

  it('agrees in Almost done, Out now, Season complete and Catching up', () => {
    const almost = varied({
      watched: watched([...range(1, 1, 8), ...range(2, 1, 7)]),
    });
    expect(buildAlmostDone([almost]).items[0]?.timeLeftMinutes).toBe(52);
    expect(buildOutNow([almost], NOW)[0]?.runtimeMinutes).toBe(52);

    const complete = varied({ watched: watched(range(1, 1, 8)) });
    expect(buildOutNow([complete], NOW)[0]?.runtimeMinutes).toBe(305);

    const stale = varied({
      facts: facts({
        episodeRuntime: 55,
        lastEpisodeToAir: ep(2, 8, day(-15)),
      }),
      watched: watched(range(1, 1, 8)),
    });
    expect(buildCatchingUp([stale], NOW)[0]?.runtimeMinutes).toBe(305);
    // each chip's own minutes, for its "2h 52m left"
    expect(buildCatchingUp([stale], NOW)[0]?.episodeRuntimes).toEqual([
      40, 34, 38, 36, 35, 33, 37, 52,
    ]);
  });

  it('falls back to the season’s mean, then the series’ average, then nothing', () => {
    const gap = varied({ runtimes: { 2: [40, 0, 0, 0, 0, 0, 0, 50] } });
    // E6, E7 unknown: the season's mean of 40 and 50
    expect(buildUpNext([gap])[0]?.timeLeftMinutes).toBe(140);

    const none = state({ facts: facts({ episodeRuntime: 55 }) });
    expect(buildUpNext([none])[0]?.timeLeftMinutes).toBe(165);

    const unknown = state({ facts: facts({ episodeRuntime: null }) });
    expect(buildUpNext([unknown])[0]).toMatchObject({
      runtime: null,
      timeLeftMinutes: null,
    });
  });
});

describe('episodes numbered on across seasons', () => {
  const seasons = [
    { airDate: '2020-01-01', episodeCount: 8, seasonNumber: 1 },
    {
      airDate: '2021-01-01',
      episodeCount: 8,
      firstEpisodeNumber: 9,
      seasonNumber: 2,
    },
    {
      airDate: day(6),
      episodeCount: 8,
      firstEpisodeNumber: 17,
      seasonNumber: 3,
    },
  ];
  const numberedOn = (overrides: Partial<SeriesFacts> = {}) =>
    facts({
      lastEpisodeToAir: { ...ep(2, 16, day(-1)), episodeType: 'finale' },
      seasons,
      ...overrides,
    });

  it('Up next: the season’s real numbers, its finale and its minutes', () => {
    const [item] = buildUpNext([
      state({
        facts: numberedOn(),
        runtimes: {
          2: [
            ...Array.from({ length: 8 }, () => 0),
            40,
            41,
            42,
            43,
            44,
            45,
            46,
            47,
          ],
        },
        watched: watched([...range(1, 1, 8), ...range(2, 9, 15)]),
      }),
    ]);
    expect(item).toMatchObject({
      code: 'S02E16',
      firstEpisodeNumber: 9,
      isLatest: true,
      runtime: 47,
      seasonFinale: true,
      seasonTotal: 8,
      seasonWatched: 7,
      timeLeftMinutes: 47,
      toWatch: 1,
    });
    // Indexed by episode − 1, like the series' runtimes
    expect(item?.seasonRuntimes).toEqual([
      0, 0, 0, 0, 0, 0, 0, 0, 40, 41, 42, 43, 44, 45, 46, 47,
    ]);
    // a season starting at 1 leaves the first number out
    expect(buildUpNext([state()])[0]).not.toHaveProperty('firstEpisodeNumber');
  });

  it('Almost done: the season’s first number with the episodes left', () => {
    const almost = state({
      facts: numberedOn(),
      watched: watched([...range(1, 1, 8), ...range(2, 9, 15)]),
    });
    expect(buildAlmostDone([almost]).items[0]).toMatchObject({
      code: 'S02E16',
      firstEpisodeNumber: 9,
      seasonTotal: 8,
      unwatchedEpisodes: [16],
    });
    // a season starting at 1 leaves the first number out
    const plain = state({
      watched: watched([...range(1, 1, 8), ...range(2, 1, 7)]),
    });
    expect(buildAlmostDone([plain]).items[0]).not.toHaveProperty(
      'firstEpisodeNumber',
    );
  });

  it('Out now: a season that just finished is complete', () => {
    const fresh = state({
      facts: numberedOn(),
      watched: watched(range(1, 1, 8)),
    });
    expect(buildOutNow([fresh], NOW)).toEqual([
      expect.objectContaining({
        episodes: 8,
        kind: 'season-complete',
        season: 2,
      }),
    ]);
  });

  it('Catching up: the next season’s first episode is its premiere', () => {
    const lagging = state({
      facts: numberedOn({
        lastEpisodeToAir: { ...ep(2, 16, day(-30)), episodeType: 'finale' },
        nextEpisodeToAir: ep(3, 17, day(6)),
      }),
      watched: watched([...range(1, 1, 8), ...range(2, 9, 12)]),
    });
    const [row] = buildCatchingUp([lagging], NOW);
    expect(row?.episodes).toEqual(['S02E13', 'S02E14', 'S02E15', 'S02E16']);
    expect(row?.runway).toEqual({
      date: day(6),
      daysToGo: 6,
      season: 3,
      state: 'upcoming',
    });
  });

  it('Coming up: premiere and finale by the season’s real numbers', () => {
    const tickets = buildComingUp(
      [
        {
          onWatchlist: false,
          state: state({
            facts: numberedOn({ id: 1, nextEpisodeToAir: ep(3, 17, day(6)) }),
          }),
        },
        {
          onWatchlist: false,
          state: state({
            facts: numberedOn({
              id: 2,
              lastEpisodeToAir: ep(2, 15, day(-6)),
              nextEpisodeToAir: ep(2, 16, day(1)),
            }),
          }),
        },
      ],
      NOW,
    );
    expect(tickets.map((ticket) => [ticket.seriesId, ticket.kind])).toEqual([
      [2, 'season-finale'],
      [1, 'season-premiere'],
    ]);
  });
});

// TMDB's season count trails a running season: S2 lists 8, all 8 aired, E09
// airs next week. The count alone would call the season done.
describe('a season whose count trails its episodes', () => {
  const trailing = facts({
    lastEpisodeToAir: ep(2, 8, day(-1)),
    nextEpisodeToAir: ep(2, 9, day(6)),
  });

  it('Up next: its eighth episode is no season finale', () => {
    const [item] = buildUpNext([
      state({
        facts: trailing,
        watched: watched([...range(1, 1, 8), ...range(2, 1, 7)]),
      }),
    ]);
    expect(item).toMatchObject({ code: 'S02E08', seasonFinale: false });
  });

  it('Almost done: one episode left of a running season is not almost done', () => {
    const oneLeft = state({
      facts: trailing,
      watched: watched([...range(1, 1, 8), ...range(2, 1, 7)]),
    });
    expect(buildAlmostDone([oneLeft])).toEqual({ closest: null, items: [] });
  });

  it('Out now: a running season is no Season complete', () => {
    const behind = state({ facts: trailing, watched: watched(range(1, 1, 8)) });
    expect(buildOutNow([behind], NOW)).toEqual([]);
    expect(buildCatchingUp([behind], NOW)).toHaveLength(1);
  });

  it('a finale on its own air day, still TMDB’s next episode, is the finale', () => {
    const finaleDay = facts({
      lastEpisodeToAir: ep(2, 7, day(-7)),
      nextEpisodeToAir: { ...ep(2, 8, day(0)), episodeType: 'finale' },
    });
    const [item] = buildUpNext([
      state({
        facts: finaleDay,
        watched: watched([...range(1, 1, 8), ...range(2, 1, 7)]),
      }),
    ]);
    expect(item).toMatchObject({ code: 'S02E08', seasonFinale: true });
  });
});

describe('the finale guard: a season is all out only with a sign', () => {
  // S1 had 6 (so S2's 8 is no match for it); TMDB lists 8 and all 8 aired,
  // the last yesterday, nothing marked
  const seasons = [
    { airDate: '2020-01-01', episodeCount: 6, seasonNumber: 1 },
    { airDate: '2021-01-01', episodeCount: 8, seasonNumber: 2 },
  ];
  const unmarked = facts({
    lastEpisodeToAir: ep(2, 8, day(-1)),
    numberOfEpisodes: 14,
    seasons,
  });

  it('a listed count alone is no finale, no Almost done and no Season complete', () => {
    const oneLeft = state({
      facts: unmarked,
      watched: watched([...range(1, 1, 6), ...range(2, 1, 7)]),
    });
    expect(buildUpNext([oneLeft])[0]).toMatchObject({ seasonFinale: false });
    expect(buildAlmostDone([oneLeft]).items).toEqual([]);
    const behind = state({ facts: unmarked, watched: watched(range(1, 1, 6)) });
    expect(
      buildOutNow([behind], NOW).filter((row) => row.kind !== 'episode'),
    ).toEqual([]);
  });

  it('a season the facts date no episode of (TMDB stuck on S1) is all out by its aired count', () => {
    const stuck = state({
      facts: facts({ lastEpisodeToAir: ep(1, 8, day(-1)), status: 'Ended' }),
      watched: watched([...range(1, 1, 8), ...range(2, 1, 7)]),
    });
    expect(buildAlmostDone([stuck]).items).toEqual([
      expect.objectContaining({ season: 2, toGo: 1 }),
    ]);
  });

  it('three quiet weeks make it all out: Season complete from that day', () => {
    const quiet = state({
      facts: facts({
        lastEpisodeToAir: ep(2, 8, day(-21)),
        numberOfEpisodes: 14,
        seasons,
      }),
      watched: watched(range(1, 1, 6)),
    });
    expect(buildOutNow([quiet], NOW)).toEqual([
      expect.objectContaining({
        airDate: day(0),
        kind: 'season-complete',
        season: 2,
      }),
    ]);
  });

  it('tells a client which seasons are all out, earlier ones too, for a finale after a mark or an unmark', () => {
    const [item] = buildUpNext([
      state({ watched: watched([...range(1, 1, 8), ...range(2, 1, 5)]) }),
    ]);
    expect(item?.allOutSeasons).toEqual([1, 2]);
    const [running] = buildUpNext([
      state({
        facts: unmarked,
        watched: watched([...range(1, 1, 6), ...range(2, 1, 5)]),
      }),
    ]);
    // the season before the one airing is all out; the airing one isn't
    expect(running?.allOutSeasons).toEqual([1]);
  });

  it('a season as long as the one before is all out on its last day: the finale and Season complete', () => {
    const matched = facts({ lastEpisodeToAir: ep(2, 8, day(-1)) });
    const oneLeft = state({
      facts: matched,
      watched: watched([...range(1, 1, 8), ...range(2, 1, 7)]),
    });
    expect(buildUpNext([oneLeft])[0]).toMatchObject({ seasonFinale: true });
    const behind = state({ facts: matched, watched: watched(range(1, 1, 8)) });
    expect(buildOutNow([behind], NOW)).toEqual([
      expect.objectContaining({
        airDate: day(-1),
        kind: 'season-complete',
        season: 2,
      }),
    ]);
  });
});
