import { describe, expect, it } from 'vitest';

import { buildAlmostDone, buildUpNext } from './blocks';
import {
  DAY,
  day,
  ep,
  facts,
  NOW,
  range,
  state,
  watched,
} from './blocks.fixtures';

describe('Up next', () => {
  it('is the first unwatched episode after the last watched one', () => {
    const [item] = buildUpNext([state()]);

    expect(item).toMatchObject({
      code: 'S02E06',
      isLatest: false,
      lastWatchedCode: 'S02E05',
      seasonDone: 5,
      seasonTotal: 8,
      seasonWatched: 5,
      timeLeftMinutes: 150,
      toWatch: 3,
    });
  });

  it('counts a skipped episode of the season as done, not watched', () => {
    const [item] = buildUpNext([
      state({ prefs: { paused: null, pausedAt: null, skipped: ['S02E06'] } }),
    ]);
    expect(item).toMatchObject({
      code: 'S02E07',
      seasonDone: 6,
      seasonWatched: 5,
      toWatch: 2,
    });
  });

  it('skips skipped episodes and falls back to a hole when nothing is after', () => {
    const skipping = state({
      prefs: { paused: null, pausedAt: null, skipped: ['S02E06'] },
      watched: watched([...range(1, 1, 8), ...range(2, 1, 5), [2, 7], [2, 8]]),
    });
    expect(buildUpNext([skipping])).toEqual([]);

    const hole = state({
      watched: watched([
        ...range(1, 1, 3),
        ...range(1, 5, 8),
        ...range(2, 1, 8),
      ]),
    });
    expect(buildUpNext([hole])[0]?.code).toBe('S01E04');
  });

  it('counts only the season’s aired episodes as watched', () => {
    // A made-up S02E00 and a not yet aired S02E09 don't add to "5 of 8"
    const [item] = buildUpNext([
      state({
        watched: watched([
          ...range(1, 1, 8),
          ...range(2, 1, 5),
          [2, 0],
          [2, 9],
        ]),
      }),
    ]);
    expect(item).toMatchObject({ code: 'S02E06', seasonWatched: 5 });
  });

  it('is the first aired episode with no mark, even before the last watched one', () => {
    // S1 complete, S2 E1–E5 watched, then S2 E2 unmarked: Next up is S2 E2.
    const unmarked = state({
      watched: watched([...range(1, 1, 8), [2, 1], ...range(2, 3, 5)]),
    });
    expect(buildUpNext([unmarked])[0]?.code).toBe('S02E02');
  });

  it('flags the latest episode, the season finale and a TBA next season', () => {
    const finale = state({
      watched: watched([...range(1, 1, 8), ...range(2, 1, 7)]),
    });
    const [item] = buildUpNext([finale]);

    expect(item).toMatchObject({
      code: 'S02E08',
      isLatest: true,
      nextSeasonTba: true,
      seasonFinale: true,
    });
  });

  it('flags the latest regular episode when TMDB’s latest is a special', () => {
    // A special aired yesterday; S2 E8 is the latest regular episode
    const special = state({
      facts: facts({ lastEpisodeToAir: ep(0, 3, day(-1)), status: 'Ended' }),
      watched: watched([...range(1, 1, 8), ...range(2, 1, 7)]),
    });
    expect(buildUpNext([special])[0]).toMatchObject({
      code: 'S02E08',
      isLatest: true,
    });
  });

  it('shows when the next episode airs', () => {
    const airing = state({
      facts: facts({ nextEpisodeToAir: ep(2, 9, day(3)) }),
    });

    expect(buildUpNext([airing])[0]?.nextToAir).toEqual({
      airDate: day(3),
      episode: 9,
      season: 2,
    });
  });

  it('says Last watched from the newest dated regular watch, never a special', () => {
    // S2 E5 a month ago, then the Christmas special today
    const [item] = buildUpNext([
      state({
        watched: [
          ...watched([...range(1, 1, 8), ...range(2, 1, 5)], NOW - 30 * DAY),
          { episodeNumber: 1, seasonNumber: 0, watchedAt: NOW },
        ],
      }),
    ]);
    expect(item).toMatchObject({
      lastWatchedAt: NOW - 30 * DAY,
      lastWatchedCode: 'S02E05',
    });
  });

  it('says Last watched with the episode of that watch, not the highest one', () => {
    // A rewatch of S1 E2 yesterday, after S2 E5 a month ago
    const [item] = buildUpNext([
      state({
        watched: [
          ...watched([[1, 1], ...range(2, 1, 5)], NOW - 30 * DAY),
          ...watched([[1, 2]], NOW - DAY),
        ],
      }),
    ]);
    expect(item).toMatchObject({
      lastWatchedAt: NOW - DAY,
      lastWatchedCode: 'S01E02',
    });
  });

  it('lists the most recently watched first, and leaves hidden shows out', () => {
    const older = state({
      facts: facts({ id: 2 }),
      watched: watched(range(1, 1, 2), NOW - 5 * 86_400_000),
    });
    const hidden = state({
      facts: facts({ id: 3 }),
      prefs: { paused: 'hide', pausedAt: 1, skipped: [] },
    });

    expect(
      buildUpNext([older, state(), hidden]).map((item) => item.seriesId),
    ).toEqual([1, 2]);
  });
});

describe('Almost done', () => {
  it('lists seasons that are fully aired with one or two episodes to go', () => {
    const one = state({
      watched: watched([...range(1, 1, 8), ...range(2, 1, 7)]),
    });
    const two = state({
      facts: facts({ id: 2 }),
      watched: watched([...range(1, 1, 8), ...range(2, 1, 6)]),
    });
    const far = state({ facts: facts({ id: 3 }) });

    const { closest, items } = buildAlmostDone([far, two, one]);

    expect(items.map((item) => [item.seriesId, item.toGo])).toEqual([
      [1, 1],
      [2, 2],
    ]);
    expect(items[0]).toMatchObject({ code: 'S02E08', timeLeftMinutes: 50 });
    expect(closest).toBeNull();
  });

  it('names the closest show when none is within two', () => {
    const far = state({
      watched: watched(range(1, 1, 8).concat(range(2, 1, 4))),
    });

    expect(buildAlmostDone([far])).toEqual({
      closest: { seriesId: 1, title: 'Show', toGo: 4 },
      items: [],
    });
  });

  it('never names a season still airing as the closest', () => {
    // Season 2 has 3 of its 8 episodes out: the finish isn't in sight yet
    const airing = state({
      facts: facts({ lastEpisodeToAir: ep(2, 3, day(-1)) }),
      watched: watched(range(1, 1, 8)),
    });

    expect(buildAlmostDone([airing])).toEqual({ closest: null, items: [] });
  });

  it('names the episodes left, wherever they sit in the season', () => {
    // E01 skipped, E02–E08 watched: 7 of 8, the one to go is the first
    const gap = state({
      watched: watched([...range(1, 1, 8), ...range(2, 2, 8)]),
    });

    expect(buildAlmostDone([gap]).items[0]).toMatchObject({
      code: 'S02E01',
      seasonTotal: 8,
      toGo: 1,
      unwatchedEpisodes: [1],
    });
  });

  it('does not count a season that is still airing', () => {
    const airing = state({
      facts: facts({
        lastEpisodeToAir: ep(2, 6, day(-1)),
        nextEpisodeToAir: ep(2, 7, day(6)),
      }),
      watched: watched([...range(1, 1, 8), ...range(2, 1, 5)]),
    });

    expect(buildAlmostDone([airing]).items).toEqual([]);
  });
});
