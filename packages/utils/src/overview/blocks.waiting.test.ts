import { describe, expect, it } from 'vitest';
import { buildCatchingUp } from './catchingUp';
import { buildComingUp, buildHeldLater } from './comingUp';
import { DAY, day, ep, facts, NOW, range, state, watched } from './fixtures';
import { buildOutNow } from './outNow';
import { buildPaused } from './paused';
import type { ShowInput } from './showState';
import { buildUpNext } from './upNext';

describe('Wait for the full season', () => {
  // S3: ten weekly episodes from day −42; seven out (the latest yesterday),
  // E08 in 6 days, all ten out in 20 days (E10, marked the finale)
  const airing = facts({
    lastEpisodeToAir: ep(3, 7, day(-1)),
    nextEpisodeToAir: ep(3, 8, day(6)),
    seasons: [
      { airDate: '2020-01-01', episodeCount: 8, seasonNumber: 1 },
      { airDate: '2021-01-01', episodeCount: 8, seasonNumber: 2 },
      { airDate: day(-43), episodeCount: 10, seasonNumber: 3 },
    ],
  });
  const BINGE = { count: 10, date: day(20) };
  const waitFor = (season: number, until: string | null = day(20)) => ({
    paused: null,
    pausedAt: null,
    skipped: [],
    waitSeason: { at: NOW - DAY, season, until },
  });
  const onS3 = watched([...range(1, 1, 8), ...range(2, 1, 8)]);
  const waitingState = (overrides: Partial<ShowInput> = {}) => ({
    ...state({ facts: airing, prefs: waitFor(3), watched: onS3, ...overrides }),
    binge: BINGE,
  });

  it('leaves Up next, Catching up and Out now’s episode rows, like Stopped', () => {
    const notWaiting = state({ facts: airing, watched: onS3 });
    expect(buildUpNext([notWaiting])).toHaveLength(1);
    expect(buildCatchingUp([notWaiting], NOW)).toHaveLength(1);

    expect(buildUpNext([waitingState()])).toEqual([]);
    expect(buildCatchingUp([waitingState()], NOW)).toEqual([]);
    const twoBehind = waitingState({
      watched: watched([
        ...range(1, 1, 8),
        ...range(2, 1, 8),
        ...range(3, 1, 6),
      ]),
    });
    expect(buildOutNow([twoBehind], NOW)).toEqual([]);
    expect(buildOutNow([{ ...twoBehind, waiting: null }], NOW)).toHaveLength(1);
  });

  it('keeps a show you still watch an earlier season of in Up next', () => {
    const behind = waitingState({ watched: watched(range(1, 1, 8)) });
    expect(buildUpNext([behind])).toEqual([
      expect.objectContaining({ code: 'S02E01' }),
    ]);
  });

  it('Coming up keeps one ticket: the binge day, all 10 out, waiting', () => {
    const [ticket] = buildComingUp(
      [{ onWatchlist: true, state: waitingState() }],
      NOW,
    );
    expect(ticket).toMatchObject({
      date: day(20),
      daysToGo: 20,
      episode: 10,
      kind: 'season-finale',
      season: 3,
      waiting: {},
    });
    expect(ticket?.allOut).toEqual({ count: 10, date: day(20) });
  });

  it('says how many parts a season in a few drops comes in', () => {
    const drops = {
      ...waitingState(),
      binge: { count: 10, date: day(20), parts: 3 },
    };
    expect(buildComingUp([{ onWatchlist: false, state: drops }], NOW)).toEqual([
      expect.objectContaining({
        allOut: { count: 10, date: day(20), parts: 3 },
      }),
    ]);
  });

  it('without its season’s episodes (the read failed) keeps the ticket on the day it was chosen with', () => {
    const unread = { ...waitingState(), binge: undefined };
    expect(buildComingUp([{ onWatchlist: false, state: unread }], NOW)).toEqual(
      [
        expect.objectContaining({
          date: day(20),
          episode: 10,
          waiting: {},
        }),
      ],
    );
    expect(
      buildComingUp([{ onWatchlist: false, state: unread }], NOW)[0],
    ).not.toHaveProperty('allOut');
    const undatedWait = waitingState({ prefs: waitFor(3, null) });
    expect(
      buildComingUp(
        [{ onWatchlist: false, state: { ...undatedWait, binge: undefined } }],
        NOW,
      ),
    ).toEqual([]);
  });

  it('says where the binge day moved from when TMDB moved it', () => {
    const moved = { ...waitingState(), binge: { count: 11, date: day(27) } };
    expect(buildComingUp([{ onWatchlist: false, state: moved }], NOW)).toEqual([
      expect.objectContaining({
        allOut: { count: 11, date: day(27) },
        date: day(27),
        waiting: { movedFrom: day(20) },
      }),
    ]);
  });

  it('has no ticket while the binge day is past 30 days or not dated yet', () => {
    const far = { ...waitingState(), binge: { count: 10, date: day(40) } };
    const undated = { ...waitingState(), binge: { count: 10, date: null } };
    expect(buildComingUp([{ onWatchlist: false, state: far }], NOW)).toEqual(
      [],
    );
    expect(
      buildComingUp([{ onWatchlist: false, state: undated }], NOW),
    ).toEqual([]);
  });

  it('joins Later while the binge day is past 30 days, from the day it was chosen; not dated yet, no row', () => {
    const source = (binge: { count: number; date: string | null }) => [
      { onWatchlist: false, state: { ...waitingState(), binge } },
    ];
    expect(buildHeldLater(source({ count: 10, date: day(40) }), NOW)).toEqual([
      {
        count: 10,
        date: day(40),
        posterImage: expect.any(String),
        season: 3,
        seriesId: 1,
        since: NOW - DAY,
        slug: 'show',
        title: 'Show',
      },
    ]);
    // a finished show is a row only with its return date: so is a wait
    expect(buildHeldLater(source({ count: 10, date: null }), NOW)).toEqual([]);
    // within the 30 days it is a ticket instead
    expect(buildHeldLater(source(BINGE), NOW)).toEqual([]);
  });

  it('says when a held season starts while its premiere is still to come', () => {
    const announced = facts({
      ...airing,
      lastEpisodeToAir: ep(2, 8, day(-300)),
      nextEpisodeToAir: ep(3, 1, day(36)),
      seasons: [
        { airDate: '2020-01-01', episodeCount: 8, seasonNumber: 1 },
        { airDate: '2021-01-01', episodeCount: 8, seasonNumber: 2 },
        { airDate: day(36), episodeCount: 10, seasonNumber: 3 },
      ],
    });
    const held = {
      ...state({ facts: announced, prefs: waitFor(3, null), watched: onS3 }),
      binge: { count: 10, date: day(99) },
    };
    expect(buildHeldLater([{ onWatchlist: true, state: held }], NOW)).toEqual([
      expect.objectContaining({ date: day(99), starts: day(36) }),
    ]);
  });

  it('without its season’s episodes keeps the day it was chosen with; never a hidden show', () => {
    const unread = {
      ...waitingState({ prefs: waitFor(3, day(45)) }),
      binge: undefined,
    };
    expect(
      buildHeldLater([{ onWatchlist: false, state: unread }], NOW),
    ).toEqual([expect.objectContaining({ count: null, date: day(45) })]);
    const hidden = {
      ...waitingState(),
      binge: { count: 10, date: day(40) },
      paused: 'stop' as const,
    };
    expect(
      buildHeldLater([{ onWatchlist: false, state: hidden }], NOW),
    ).toEqual([]);
  });

  it('ends by itself on the binge day: back first in Up next, Season complete in Out now', () => {
    // All ten out today (E10 marked the finale); a show watched an hour ago
    const done = facts({
      ...airing,
      lastEpisodeToAir: { ...ep(3, 10, day(0)), episodeType: 'finale' },
      nextEpisodeToAir: null,
    });
    const back = state({ facts: done, prefs: waitFor(3), watched: onS3 });
    const recent = state({
      facts: facts({ id: 2 }),
      watched: watched([...range(1, 1, 8), [2, 1]], NOW - 3_600_000),
    });
    expect(back.waiting).toBeNull();
    expect(buildUpNext([recent, back]).map((item) => item.seriesId)).toEqual([
      1, 2,
    ]);
    expect(buildOutNow([back], NOW)).toEqual([
      expect.objectContaining({ kind: 'season-complete', season: 3 }),
    ]);
    // the tile says the day it came out in full ("All 10 out today")
    expect(buildUpNext([back])[0]).toMatchObject({
      allOutOn: day(0),
      code: 'S03E01',
    });
    expect(buildUpNext([recent])[0]).not.toHaveProperty('allOutOn');
    // still watching an earlier season: that tile isn't the comeback
    const behind = state({
      facts: done,
      prefs: waitFor(3),
      watched: watched(range(1, 1, 8)),
    });
    expect(buildUpNext([behind])[0]).toMatchObject({ code: 'S02E01' });
    expect(buildUpNext([behind])[0]).not.toHaveProperty('allOutOn');
  });

  it('ends when TMDB says the show is over: a season that never completes', () => {
    const cancelled = state({
      facts: facts({ ...airing, nextEpisodeToAir: null, status: 'Canceled' }),
      prefs: waitFor(3),
      watched: onS3,
    });
    expect(cancelled.waiting).toBeNull();
  });

  it('a season cut short by a cancellation the day it ends is no comeback: 7 of 10 made it', () => {
    const cancelled = state({
      facts: facts({
        ...airing,
        lastEpisodeToAir: ep(3, 7, day(0)),
        nextEpisodeToAir: null,
        status: 'Canceled',
      }),
      prefs: waitFor(3),
      watched: onS3,
    });
    expect(buildUpNext([cancelled])[0]).toMatchObject({ code: 'S03E01' });
    expect(buildUpNext([cancelled])[0]).not.toHaveProperty('allOutOn');
  });

  it('a cancelled show’s season cut short is Season complete · cancelled in Out now', () => {
    // S3 announced 10, 7 aired, the last yesterday; TMDB marks it Canceled
    const cancelled = state({
      facts: facts({ ...airing, nextEpisodeToAir: null, status: 'Canceled' }),
      prefs: waitFor(3),
      watched: onS3,
    });
    expect(buildOutNow([cancelled], NOW)).toEqual([
      expect.objectContaining({
        cancelled: true,
        episodes: 7,
        kind: 'season-complete',
        season: 3,
      }),
    ]);
  });

  it('Up next carries its airing season’s binge day (“7 of 10 out · all out …”)', () => {
    const behind = state({
      facts: airing,
      watched: watched([
        ...range(1, 1, 8),
        ...range(2, 1, 8),
        ...range(3, 1, 3),
      ]),
    });
    expect(buildUpNext([{ ...behind, binge: BINGE }])).toEqual([
      expect.objectContaining({ binge: { count: 10, date: day(20) } }),
    ]);
    expect(buildUpNext([behind])[0]).not.toHaveProperty('binge');
  });

  it('Paused counts its 3 months from the binge day, never while waiting', () => {
    const longAgo = watched(
      [...range(1, 1, 8), ...range(2, 1, 8)],
      NOW - 200 * DAY,
    );
    // S3 premiered 150 days ago: Paused would ask about it by its premiere
    const seasons = [
      ...airing.seasons.slice(0, 2),
      { airDate: day(-150), episodeCount: 10, seasonNumber: 3 },
    ];
    const waiting = waitingState({
      facts: { ...airing, seasons },
      watched: longAgo,
    });
    expect(waiting.waiting).not.toBeNull();
    expect(buildPaused([waiting], NOW)).toEqual([]);
    const allOut = (daysAgo: number) =>
      state({
        facts: facts({
          ...airing,
          lastEpisodeToAir: {
            ...ep(3, 10, day(-daysAgo)),
            episodeType: 'finale',
          },
          nextEpisodeToAir: null,
          seasons,
        }),
        prefs: waitFor(3),
        watched: longAgo,
      });
    expect(buildPaused([allOut(30)], NOW)).toEqual([]);
    expect(buildPaused([allOut(100)], NOW)).toHaveLength(1);
  });
});
