import { describe, expect, it } from 'vitest';

import { DAY, day, ep, facts, NOW, range, state, watched } from './fixtures';
import { buildUpNext, watchingNowHoldsUntil, watchingNowOf } from './upNext';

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
    // S1 complete, S2 E1–E5 watched, then S2 E2 unmarked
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
      prefs: { paused: 'stop', pausedAt: 1, skipped: [] },
    });

    expect(
      buildUpNext([older, state(), hidden]).map((item) => item.seriesId),
    ).toEqual([1, 2]);
  });

  it('carries lastWatchedSource when the last regular watch has one, and omits it otherwise', () => {
    const [synced] = buildUpNext([
      state({
        watched: [
          ...watched(range(1, 1, 8), NOW - 2 * DAY),
          ...watched(range(2, 1, 4), NOW - 2 * DAY),
          {
            episodeNumber: 5,
            seasonNumber: 2,
            source: 'prime-sync',
            watchedAt: NOW - DAY,
          },
        ],
      }),
    ]);
    expect(synced?.lastWatchedSource).toBe('prime-sync');

    const [plain] = buildUpNext([state()]);
    expect('lastWatchedSource' in (plain ?? {})).toBe(false);
  });
});

describe('what someone is watching now', () => {
  const series = (id: number, lastWatchedDaysAgo: number) =>
    state({
      facts: facts({ id, slug: `show-${id}`, title: `Show ${id}` }),
      watched: watched(
        [...range(1, 1, 8), ...range(2, 1, 5)],
        NOW - lastWatchedDaysAgo * DAY,
      ),
    });

  it('is Up next’s first series', () => {
    const states = [series(1, 3), series(2, 1)];
    expect(watchingNowOf(states)).toEqual({
      seriesId: 2,
      slug: 'show-2',
      title: 'Show 2',
    });
    expect(watchingNowOf(states)?.seriesId).toBe(
      buildUpNext(states)[0]?.seriesId,
    );
  });

  it('passes over a series set aside, as Up next does', () => {
    const snoozed = state({
      facts: facts({ id: 2, slug: 'show-2', title: 'Show 2' }),
      prefs: {
        paused: 'snooze',
        pausedAt: NOW - DAY,
        skipped: [],
        snoozedUntil: NOW + DAY,
      },
    });
    expect(watchingNowOf([series(1, 3), snoozed])?.seriesId).toBe(1);
    expect(watchingNowOf([snoozed])).toBeNull();
    expect(watchingNowOf([])).toBeNull();
  });
});

describe('how long what someone is watching now holds', () => {
  const at = Date.parse('2026-11-12T15:30:00Z');
  const midnight = Date.parse('2026-11-13T00:00:00Z');
  const snooze = (snoozedUntil: number) => ({
    paused: 'snooze' as const,
    snoozedUntil,
  });

  it('holds until the next UTC midnight, when air dates move on', () => {
    expect(watchingNowHoldsUntil([], at)).toBe(midnight);
    expect(watchingNowHoldsUntil([], midnight)).toBe(midnight + DAY);
  });

  it('holds only until a snooze ends that day', () => {
    const ends = Date.parse('2026-11-12T18:00:00Z');
    expect(
      watchingNowHoldsUntil([snooze(midnight + DAY), snooze(ends)], at),
    ).toBe(ends);
  });

  it('passes over snoozes that ended and answers that are no snooze', () => {
    expect(
      watchingNowHoldsUntil(
        [
          snooze(at - 1),
          snooze(at),
          { paused: 'stop', snoozedUntil: at + 1 },
          { paused: null, snoozedUntil: null },
        ],
        at,
      ),
    ).toBe(midnight);
  });
});
