import type { UpNextItem } from '@tvseri.es/schemas';
import { describe, expect, it } from 'vitest';

import type { SeriesBase } from './types';
import { liveUpNext } from './upNext';

const DAY = 86_400_000;
const NOW = Date.UTC(2026, 10, 11, 12);

const view = (overrides: Partial<SeriesBase> = {}): SeriesBase => ({
  over: false,
  prefs: null,
  seasons: [
    { airedEpisodeCount: 3, episodeCount: 3, seasonNumber: 1 },
    { airedEpisodeCount: 4, episodeCount: 6, seasonNumber: 2 },
  ],
  seriesId: 7,
  skipped: [],
  status: null,
  watched: {
    S01E01: { runtime: 50, watchedAt: NOW - 9 * DAY },
    S01E02: { runtime: 50, watchedAt: NOW - 8 * DAY },
    S01E03: { runtime: 50, watchedAt: NOW - 7 * DAY },
    S02E01: { runtime: 50, watchedAt: NOW - DAY },
  },
  ...overrides,
});

/** What the overview sends for `view()`: Next up S02E02 */
const item: UpNextItem = {
  airDate: '2026-11-01',
  code: 'S02E02',
  episode: 2,
  episodeTitle: 'Fallen',
  isLatest: false,
  lastWatchedAt: NOW - DAY,
  lastWatchedCode: 'S02E01',
  nextSeasonTba: false,
  nextToAir: { airDate: '2026-11-15', episode: 5, season: 2 },
  posterImage: '/p.jpg',
  runtime: 40,
  season: 2,
  seasonDone: 1,
  seasonFinale: false,
  // Season 2's lengths vary; E05 and E06 haven't aired (no runtime yet)
  seasonRuntimes: [50, 40, 45, 55, 0, 0],
  seasonTotal: 6,
  seasonWatched: 1,
  seriesId: 7,
  slug: 'show',
  timeLeftMinutes: 140,
  title: 'Show',
  toWatch: 3,
};

describe('liveUpNext', () => {
  it('keeps the server item while the show is not seeded', () => {
    expect(liveUpNext(item, undefined)).toBe(item);
  });

  it('a seed that agrees is the server item itself (a warm-up never redraws)', () => {
    expect(liveUpNext(item, view())).toBe(item);
    // an older answer, without the season's done count
    const { seasonDone: _, ...older } = item;
    expect(liveUpNext(older, view())).toBe(older);
  });

  it('an unavailable view is no evidence: the server item stays', () => {
    const unavailable = {
      ...view({ watched: {} }),
      unavailable: true as const,
    };
    expect(liveUpNext(item, unavailable)).toBe(item);
  });

  it('a seed that hasn’t listed the season yet keeps the item: the overview saw it', () => {
    const unlisted = view({
      seasons: [{ airedEpisodeCount: 3, episodeCount: 3, seasonNumber: 1 }],
    });
    expect(liveUpNext(item, unlisted)).toBe(item);
  });

  it('a seed that knows less of a later season keeps Latest episode as the overview said', () => {
    const latest = { ...item, isLatest: true };
    expect(liveUpNext(latest, view())).toBe(latest);
  });

  it('a seed a day behind on release day keeps the item: the overview saw its episodes aired', () => {
    const behind = view({
      seasons: [
        { airedEpisodeCount: 3, episodeCount: 3, seasonNumber: 1 },
        { airedEpisodeCount: 1, episodeCount: 4, seasonNumber: 2 },
      ],
    });
    expect(liveUpNext(item, behind)).toBe(item);
  });

  it('an unmark before its episode moves it back, as the next load does', () => {
    const { S01E02: _, ...watched } = view().watched;
    expect(liveUpNext(item, view({ watched }))).toEqual({
      ...item,
      airDate: undefined,
      code: 'S01E02',
      episode: 2,
      episodeTitle: undefined,
      isLatest: false,
      runtime: null,
      season: 1,
      seasonDone: 2,
      seasonRuntimes: undefined,
      seasonTotal: 3,
      seasonWatched: 2,
      timeLeftMinutes: null,
      toWatch: 1,
    });
  });

  it('a mark later in the season recounts it, on the same episode', () => {
    const marked = view({
      watched: { ...view().watched, S02E04: { runtime: 0, watchedAt: NOW } },
    });
    expect(liveUpNext(item, marked)).toEqual({
      ...item,
      lastWatchedAt: NOW,
      lastWatchedCode: 'S02E04',
      seasonDone: 2,
      seasonWatched: 2,
      // E02 + E03
      timeLeftMinutes: 85,
      toWatch: 2,
    });
  });

  it('leaves Up next once nothing regular is watched: the show leaves In progress', () => {
    expect(liveUpNext(item, view({ watched: {} }))).toBeNull();
  });

  it('moves on to the next episode after a mark', () => {
    const marked = view({
      watched: {
        ...view().watched,
        S02E02: { runtime: 0, watchedAt: NOW },
      },
    });
    expect(liveUpNext(item, marked)).toEqual({
      ...item,
      airDate: undefined,
      code: 'S02E03',
      episode: 3,
      episodeTitle: undefined,
      lastWatchedAt: NOW,
      lastWatchedCode: 'S02E02',
      runtime: 45,
      seasonDone: 2,
      seasonWatched: 2,
      // E03 + E04: their own runtimes, never 50 × 2
      timeLeftMinutes: 100,
      toWatch: 2,
    });
  });

  it('drops the comeback once its episode is marked: the watch ended the wait, as on the next load', () => {
    const marked = view({
      watched: { ...view().watched, S02E02: { runtime: 0, watchedAt: NOW } },
    });
    const back = { ...item, allOutOn: '2026-11-11' };
    expect(liveUpNext(back, view())).toBe(back);
    expect(liveUpNext(back, marked)).not.toHaveProperty('allOutOn');
  });

  it('keeps the comeback while the wait is still kept for its season', () => {
    const waited = view({
      prefs: {
        firstTrackingAnsweredAt: null,
        neverAskBefore: false,
        waitSeason: { at: NOW - 30 * DAY, season: 2, until: null },
      },
    });
    const { S01E01: _, ...watched } = waited.watched;
    const back = { ...item, allOutOn: '2026-11-11' };
    // an unmark in another season ends no wait; the tile moves back to it
    expect(liveUpNext(back, { ...waited, watched })).not.toHaveProperty(
      'allOutOn',
    );
    const recounted = {
      ...waited,
      skipped: ['S02E04' as const],
    };
    expect(liveUpNext(back, recounted)).toMatchObject({
      allOutOn: '2026-11-11',
      code: 'S02E02',
      toWatch: 2,
    });
  });

  it('says Last watched from the newest dated regular watch, never a special', () => {
    const marked = view({
      watched: {
        ...view().watched,
        S00E01: { runtime: 60, watchedAt: NOW },
        S02E02: { runtime: 0, watchedAt: NOW - DAY / 2 },
        S02E03: { dateUnknown: true, runtime: 0, watchedAt: NOW },
      },
    });
    expect(liveUpNext(item, marked)).toMatchObject({
      code: 'S02E04',
      lastWatchedAt: NOW - DAY / 2,
      lastWatchedCode: 'S02E02',
    });
  });

  it('says nothing about time when the season’s runtimes are not known', () => {
    const marked = view({
      watched: { ...view().watched, S02E02: { runtime: 0, watchedAt: NOW } },
    });
    const { seasonRuntimes: _, ...older } = item;
    expect(liveUpNext(older, marked)).toMatchObject({
      runtime: null,
      timeLeftMinutes: null,
    });
  });

  it('says nothing about time once it moves on to another season', () => {
    const onShortS2 = { ...item, seasonTotal: 2, toWatch: 1 };
    const marked = view({
      seasons: [
        { airedEpisodeCount: 3, episodeCount: 3, seasonNumber: 1 },
        { airedEpisodeCount: 2, episodeCount: 2, seasonNumber: 2 },
        { airedEpisodeCount: 2, episodeCount: 2, seasonNumber: 3 },
      ],
      watched: { ...view().watched, S02E02: { runtime: 0, watchedAt: NOW } },
    });
    expect(liveUpNext(onShortS2, marked)).toMatchObject({
      code: 'S03E01',
      runtime: null,
      seasonRuntimes: undefined,
      timeLeftMinutes: null,
    });
  });

  it('flags the latest aired episode it moves on to', () => {
    const marked = view({
      watched: {
        ...view().watched,
        S02E02: { runtime: 0, watchedAt: NOW },
        S02E03: { runtime: 0, watchedAt: NOW },
      },
    });
    expect(liveUpNext(item, marked)).toMatchObject({
      code: 'S02E04',
      isLatest: true,
      seasonFinale: false,
      toWatch: 1,
    });
  });

  it('flags a season finale on a season the overview says is all out', () => {
    const aired = view({
      seasons: [
        { airedEpisodeCount: 3, episodeCount: 3, seasonNumber: 1 },
        { airedEpisodeCount: 3, episodeCount: 3, seasonNumber: 2 },
      ],
      watched: {
        ...view().watched,
        S02E02: { runtime: 0, watchedAt: NOW },
      },
    });
    expect(
      liveUpNext(
        { ...item, allOutSeasons: [2], nextToAir: null, seasonTotal: 3 },
        aired,
      ),
    ).toMatchObject({
      code: 'S02E03',
      seasonFinale: true,
      seasonTotal: 3,
    });
  });

  it('flags no finale on a season the overview doesn’t call all out (TMDB may list 3 of 10)', () => {
    const aired = view({
      seasons: [
        { airedEpisodeCount: 3, episodeCount: 3, seasonNumber: 1 },
        { airedEpisodeCount: 3, episodeCount: 3, seasonNumber: 2 },
      ],
      watched: {
        ...view().watched,
        S02E02: { runtime: 0, watchedAt: NOW },
      },
    });
    for (const allOutSeasons of [[], undefined]) {
      expect(
        liveUpNext(
          { ...item, allOutSeasons, nextToAir: null, seasonTotal: 3 },
          aired,
        ),
      ).toMatchObject({ code: 'S02E03', seasonFinale: false });
    }
  });

  it('flags no finale while the season’s next episode is still to air (TMDB’s count trails)', () => {
    const trailing = view({
      seasons: [
        { airedEpisodeCount: 3, episodeCount: 3, seasonNumber: 1 },
        { airedEpisodeCount: 3, episodeCount: 3, seasonNumber: 2 },
      ],
      watched: {
        ...view().watched,
        S02E02: { runtime: 0, watchedAt: NOW },
      },
    });
    const next = { airDate: '2026-11-15', episode: 4, season: 2 };
    expect(
      liveUpNext({ ...item, nextToAir: next, seasonTotal: 3 }, trailing),
    ).toMatchObject({ code: 'S02E03', seasonFinale: false });
  });

  it('flags the finale of a season TMDB numbers on from the last', () => {
    // S2 is E4…E6 (numbered on from S1's E1…E3)
    const aired = view({
      seasons: [
        { airedEpisodeCount: 3, episodeCount: 3, seasonNumber: 1 },
        {
          airedEpisodeCount: 3,
          episodeCount: 3,
          firstEpisodeNumber: 4,
          seasonNumber: 2,
        },
      ],
      watched: {
        ...view().watched,
        S02E04: { runtime: 0, watchedAt: NOW },
        S02E05: { runtime: 0, watchedAt: NOW },
      },
    });
    const onS2 = {
      ...item,
      allOutSeasons: [2],
      code: 'S02E05',
      episode: 5,
      nextToAir: null,
      seasonTotal: 3,
    };
    expect(liveUpNext(onS2, aired)).toMatchObject({
      code: 'S02E06',
      seasonFinale: true,
      // S02E01 (a made-up code from the fixture's watched) isn't S2's own
      seasonWatched: 2,
    });
  });

  it('carries the season’s first number when it moves into another season', () => {
    const seasons = [
      { airedEpisodeCount: 3, episodeCount: 3, seasonNumber: 1 },
      {
        airedEpisodeCount: 3,
        episodeCount: 3,
        firstEpisodeNumber: 4,
        seasonNumber: 2,
      },
    ];
    const onS1 = {
      ...item,
      code: 'S01E03',
      episode: 3,
      season: 1,
      seasonDone: 2,
      seasonTotal: 3,
      toWatch: 1,
    };
    const moved = liveUpNext(
      onS1,
      view({
        seasons,
        watched: {
          S01E01: { runtime: 0, watchedAt: NOW },
          S01E02: { runtime: 0, watchedAt: NOW },
          S01E03: { runtime: 0, watchedAt: NOW },
        },
      }),
    );
    expect(moved).toMatchObject({ code: 'S02E04', firstEpisodeNumber: 4 });
    const back = liveUpNext(
      {
        ...item,
        code: 'S02E06',
        episode: 6,
        firstEpisodeNumber: 4,
        seasonDone: 2,
        seasonTotal: 3,
        toWatch: 1,
      },
      view({
        seasons: [
          ...seasons,
          { airedEpisodeCount: 2, episodeCount: 2, seasonNumber: 3 },
        ],
        watched: {
          S01E01: { runtime: 0, watchedAt: NOW },
          S01E02: { runtime: 0, watchedAt: NOW },
          S01E03: { runtime: 0, watchedAt: NOW },
          S02E04: { runtime: 0, watchedAt: NOW },
          S02E05: { runtime: 0, watchedAt: NOW },
          S02E06: { runtime: 0, watchedAt: NOW },
        },
      }),
    );
    expect(back?.code).toBe('S03E01');
    expect(back?.firstEpisodeNumber).toBeUndefined();
  });

  it('leaves Up next when nothing aired is left', () => {
    const caughtUp = view({
      skipped: ['S02E04'],
      watched: {
        ...view().watched,
        S02E02: { runtime: 0, watchedAt: NOW },
        S02E03: { runtime: 0, watchedAt: NOW },
      },
    });
    expect(liveUpNext(item, caughtUp)).toBeNull();
  });

  it('skips past episodes already marked after the item', () => {
    const marked = view({
      skipped: ['S02E03'],
      watched: {
        ...view().watched,
        S02E02: { runtime: 0, watchedAt: NOW },
      },
    });
    expect(liveUpNext(item, marked)).toMatchObject({
      code: 'S02E04',
      toWatch: 1,
    });
  });

  it('keeps lastWatchedSource on the same watch and drops it once marked locally', () => {
    const syncedItem: UpNextItem = {
      ...item,
      lastWatchedSource: 'netflix-sync',
    };
    expect(liveUpNext(syncedItem, view())).toBe(syncedItem);

    const markedLocally = view({
      watched: {
        ...view().watched,
        S02E02: { runtime: 0, watchedAt: NOW },
      },
    });
    const moved = liveUpNext(syncedItem, markedLocally);
    expect(moved).toMatchObject({
      code: 'S02E03',
      lastWatchedCode: 'S02E02',
    });
    expect(moved?.lastWatchedSource).toBeUndefined();
  });
});
