import type { UpNextItem } from '@tvseri.es/schemas';
import { describe, expect, it } from 'vitest';

import {
  airedPercent,
  allOutTodayLabel,
  itemLabel,
  lastWatchedLabel,
  lastWatchedSyncLabel,
  ownerFacts,
  progressLabel,
  recentSyncLabel,
  recentSyncService,
  watchedPercent,
} from './upNextCopy';

// Nov 12, 2026, 15:00 UTC
const NOW = Date.UTC(2026, 10, 12, 15);

const base: UpNextItem = {
  airDate: '2026-11-07',
  code: 'S02E02',
  episode: 2,
  episodeTitle: 'Fallen',
  isLatest: true,
  lastWatchedAt: NOW - 86_400_000,
  lastWatchedCode: 'S02E01',
  nextSeasonTba: false,
  nextToAir: { airDate: '2026-11-15', episode: 3, season: 2 },
  posterImage: '',
  runtime: 58,
  season: 2,
  seasonFinale: false,
  seasonTotal: 8,
  seasonWatched: 1,
  seriesId: 1,
  slug: 'dexter',
  timeLeftMinutes: 58,
  title: 'Dexter',
  toWatch: 1,
};

/** A season that finished airing long ago, partway through */
const finished: UpNextItem = {
  ...base,
  airDate: '2019-05-10',
  isLatest: false,
  nextToAir: null,
  runtime: 33,
  seasonTotal: 6,
  seasonWatched: 1,
  timeLeftMinutes: 149,
  toWatch: 5,
};

const texts = (item: UpNextItem) => ownerFacts(item, NOW).map((f) => f.text);

describe('progress', () => {
  it('draws watched and aired against the season', () => {
    expect(watchedPercent(base)).toBe(12.5);
    expect(airedPercent(base)).toBe(25);
  });

  it('places the airing stop by the season’s own numbers on a numbered-on show', () => {
    // Naruto Shippuden S2 is E33…E53: E37 next to air means 4 of 21 out
    expect(
      airedPercent({
        ...base,
        firstEpisodeNumber: 33,
        nextToAir: { airDate: '2026-11-20', episode: 37, season: 2 },
        seasonTotal: 21,
      }),
    ).toBeCloseTo((4 / 21) * 100);
  });

  it('fills what is done: watched or skipped, once the item says', () => {
    expect(watchedPercent({ ...base, seasonDone: 4 })).toBe(50);
  });

  it('has no airing stop once the season is out', () => {
    expect(airedPercent({ ...base, nextToAir: null })).toBe(100);
    expect(
      airedPercent({
        ...base,
        nextToAir: { airDate: '2027-01-01', episode: 1, season: 3 },
      }),
    ).toBe(100);
  });

  it('says how far through the season: "1 of 8 watched · 1 to watch"', () => {
    expect(progressLabel(base)).toEqual({
      toWatch: '1 to watch',
      watched: '1 of 8 watched',
    });
    expect(progressLabel({ ...base, seasonDone: 1 }).watched).toBe(
      '1 of 8 watched',
    );
  });

  it('with skips in the season, counts done as the fill does', () => {
    expect(progressLabel({ ...base, seasonDone: 3 })).toEqual({
      toWatch: '1 to watch',
      watched: '3 of 8 done',
    });
  });
});

describe('allOutTodayLabel', () => {
  // waited for in full: all 8 of season 2 came out today
  const back = { ...base, allOutOn: '2026-11-12', seasonWatched: 0 };

  it('says all of the season waited for is out, on the day it is', () => {
    expect(allOutTodayLabel(back, NOW)).toBe('All 8 out today');
  });

  it('says nothing the day after, or for a season nobody waited for', () => {
    expect(allOutTodayLabel(back, NOW + 86_400_000)).toBeNull();
    expect(allOutTodayLabel(base, NOW)).toBeNull();
  });
});

describe('lastWatchedLabel', () => {
  it('says yesterday and today in words, older days as a date', () => {
    expect(lastWatchedLabel(base, NOW)).toBe('Last watched S02E01 yesterday');
    expect(
      lastWatchedLabel({ ...base, lastWatchedAt: NOW - 3600_000 }, NOW),
    ).toBe('Last watched S02E01 today');
    expect(
      lastWatchedLabel({ ...base, lastWatchedAt: Date.UTC(2026, 9, 26) }, NOW),
    ).toBe('Last watched S02E01 Oct 26');
    expect(
      lastWatchedLabel({ ...base, lastWatchedAt: Date.UTC(2025, 6, 5) }, NOW),
    ).toBe('Last watched S02E01 Jul 5, 2025');
  });

  it('counts UTC days in every zone, so the server and the browser agree', () => {
    const zone = process.env.TZ;
    const now = Date.UTC(2026, 10, 11, 12);
    const at = (hour: number) => ({
      lastWatchedAt: Date.UTC(2026, 10, 10, hour),
      lastWatchedCode: 'S02E01',
    });
    const newYear = {
      ...base,
      nextToAir: { airDate: '2027-01-01', episode: 3, season: 2 },
    };
    try {
      for (const tz of ['UTC', 'Europe/Amsterdam', 'America/Los_Angeles']) {
        process.env.TZ = tz;
        // 23:30 UTC on the 10th is the 11th in Amsterdam, still the 10th in LA
        expect(lastWatchedLabel(at(23.5), now), tz).toBe(
          'Last watched S02E01 yesterday',
        );
        expect(lastWatchedLabel(at(24), now), tz).toBe(
          'Last watched S02E01 today',
        );
        expect(
          ownerFacts(newYear, Date.UTC(2026, 11, 31, 23.5)).at(-1)?.text,
          tz,
        ).toBe('Next Jan 1, 2027');
      }
    } finally {
      process.env.TZ = zone;
    }
  });

  it('is null without a last watched episode', () => {
    expect(
      lastWatchedLabel({ lastWatchedAt: null, lastWatchedCode: null }, NOW),
    ).toBeNull();
    expect(
      lastWatchedLabel({ lastWatchedAt: NOW, lastWatchedCode: null }, NOW),
    ).toBeNull();
  });
});

describe('ownerFacts: the facts line on Home and the profile', () => {
  it('airing: runtime, Latest episode, Next date', () => {
    expect(texts(base)).toEqual(['58m', 'Latest episode', 'Next Sun Nov 15']);
  });

  it('a next date in another year says the year', () => {
    const item = {
      ...base,
      nextToAir: { airDate: '2027-01-08', episode: 3, season: 2 },
    };
    expect(texts(item)).toEqual(['58m', 'Latest episode', 'Next Jan 8, 2027']);
  });

  it('a show that finished airing: Aired month, runtime, N left · time', () => {
    expect(texts(finished)).toEqual([
      'Aired May 2019',
      '33m',
      '5 left · 2h 29m',
    ]);
  });

  it('a finished show without a time left: just the count', () => {
    expect(texts({ ...finished, timeLeftMinutes: null })).toEqual([
      'Aired May 2019',
      '33m',
      '5 left',
    ]);
  });

  it('the last episode left: no "1 left" beside its own runtime', () => {
    expect(texts({ ...finished, timeLeftMinutes: 33, toWatch: 1 })).toEqual([
      'Aired May 2019',
      '33m',
    ]);
  });

  it('a finished show with nothing known but the episode', () => {
    expect(
      texts({
        ...finished,
        airDate: undefined,
        runtime: null,
        timeLeftMinutes: null,
      }),
    ).toEqual(['5 left']);
  });

  it('season finale: runtime, Season finale, Next season TBA', () => {
    const item = {
      ...base,
      isLatest: false,
      nextSeasonTba: true,
      nextToAir: null,
      seasonFinale: true,
    };
    expect(texts(item)).toEqual(['58m', 'Season finale', 'Next season TBA']);
  });

  it('a new season announced while the old one is out: no Next, it is another season’s', () => {
    const item = {
      ...finished,
      nextToAir: { airDate: '2026-12-03', episode: 1, season: 3 },
    };
    expect(texts(item)).toEqual(['Aired May 2019', '33m', '5 left · 2h 29m']);
  });

  it('a card moved on into the next season keeps no Next of the season before', () => {
    const moved = {
      ...base,
      code: 'S03E01',
      episode: 1,
      isLatest: false,
      season: 3,
    };
    expect(texts(moved)).toEqual(['Aired Nov 2026', '58m']);
  });

  it('no Next for an episode of the season that has aired already', () => {
    const today = {
      ...base,
      nextToAir: { airDate: '2026-11-12', episode: 3, season: 2 },
    };
    expect(texts(today)).toEqual(['58m', 'Latest episode']);
  });

  it('highlights only the latest episode or the finale', () => {
    expect(
      ownerFacts(base, NOW)
        .filter((fact) => fact.highlight)
        .map((fact) => fact.kind),
    ).toEqual(['latest']);
  });
});

describe('itemLabel: the card link’s name', () => {
  it('names the show, the code and the episode', () => {
    expect(itemLabel(base)).toBe('Dexter, S02E02 Fallen');
    expect(itemLabel({ ...base, episodeTitle: undefined })).toBe(
      'Dexter, S02E02',
    );
  });
});

describe('lastWatchedSyncLabel & lastWatchedLabel', () => {
  it('formats a synced watch with its service and relative day', () => {
    expect(
      lastWatchedSyncLabel({ ...base, lastWatchedSource: 'netflix-sync' }, NOW),
    ).toBe('S02E01 · Netflix, last night');
    expect(
      lastWatchedLabel({ ...base, lastWatchedSource: 'netflix-sync' }, NOW),
    ).toBe('S02E01 · Netflix, last night');

    expect(
      lastWatchedSyncLabel(
        {
          ...base,
          lastWatchedAt: NOW - 3_600_000,
          lastWatchedSource: 'netflix-sync',
        },
        NOW,
      ),
    ).toBe('S02E01 · Netflix, today');

    expect(
      lastWatchedSyncLabel(
        {
          ...base,
          lastWatchedAt: NOW - 4 * 86_400_000,
          lastWatchedSource: 'prime-sync',
        },
        NOW,
      ),
    ).toBe('S02E01 · Prime Video, Sun');
  });

  it('keeps manual, CSV, Plex, and unsourced watches plain in lastWatchedLabel', () => {
    for (const source of [undefined, 'here', 'csv', 'plex'] as const) {
      const candidate = { ...base, lastWatchedSource: source };
      expect(lastWatchedSyncLabel(candidate, NOW)).toBeNull();
      expect(lastWatchedLabel(candidate, NOW)).toBe(
        'Last watched S02E01 yesterday',
      );
    }
  });
});

describe('recentSyncService: the row line’s short form', () => {
  const synced = { ...base, lastWatchedSource: 'prime-sync' } as const;

  // "Prime Video, Mon" didn't fit a Duo row open wide: the row draws the
  // service alone rather than a cut-off day (16 Dec)
  it('is the service alone whenever the row has a line', () => {
    expect(recentSyncService(synced, NOW)).toBe('Prime Video');
    expect(recentSyncLabel(synced, NOW)).toBe('Prime Video, last night');
  });

  it('is null whenever the line is', () => {
    const old = { ...synced, lastWatchedAt: NOW - 7 * 86_400_000 };
    expect(recentSyncService(old, NOW)).toBeNull();
    expect(
      recentSyncService({ ...base, lastWatchedSource: 'here' }, NOW),
    ).toBeNull();
  });
});

describe('recentSyncLabel: an In progress row’s synced line', () => {
  const synced = { ...base, lastWatchedSource: 'bbc-sync' } as const;

  it('names the service and the day for a sync in the last week', () => {
    expect(recentSyncLabel(synced, NOW)).toBe('BBC iPlayer, last night');
    expect(
      recentSyncLabel({ ...synced, lastWatchedAt: NOW - 3 * 86_400_000 }, NOW),
    ).toBe('BBC iPlayer, Mon');
  });

  // The row's badge already says where you are, so the line leaves the code
  // out and fits beside it ("S03E03 · Prim…" cut off open wide, 16 Dec)
  it('leaves the episode code to the row’s badge', () => {
    expect(recentSyncLabel(synced, NOW)).not.toContain('S02E01');
  });

  it('says nothing once the sync is a week old', () => {
    expect(
      recentSyncLabel({ ...synced, lastWatchedAt: NOW - 7 * 86_400_000 }, NOW),
    ).toBeNull();
  });

  it('says nothing for manual, CSV, Plex or unsourced watches', () => {
    for (const source of [undefined, 'here', 'csv', 'plex'] as const) {
      expect(
        recentSyncLabel({ ...base, lastWatchedSource: source }, NOW),
      ).toBeNull();
    }
  });
});
