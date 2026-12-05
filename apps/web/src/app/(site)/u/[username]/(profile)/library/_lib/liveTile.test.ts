import { describe, expect, it } from 'vitest';

import type { SeriesBase } from '@/lib/marking/types';
import type { TileView } from '@/lib/profile/tileView';
import { liveWatchingTile } from './liveTile';

const TILE: TileView = {
  addedAt: 1,
  code: 'S01E02',
  hasAired: true,
  heart: false,
  historySeason: 1,
  id: 7,
  initial: 'b',
  line: { aired: 50, watched: 10 },
  meta: [{ kind: 'plain', text: '4 to go' }],
  on: {
    favourite: false,
    finished: false,
    stopped: false,
    watching: true,
    watchlist: false,
  },
  posterImage: '',
  slug: 'the-bear',
  title: 'The Bear',
  undated: false,
};

const view = (
  watched: ReadonlyArray<string>,
  skipped: SeriesBase['skipped'] = [],
): SeriesBase => ({
  over: false,
  prefs: null,
  seasons: [
    { airedEpisodeCount: 0, episodeCount: 2, seasonNumber: 0 },
    { airedEpisodeCount: 4, episodeCount: 4, seasonNumber: 1 },
    { airedEpisodeCount: 0, episodeCount: 6, seasonNumber: 2 },
  ],
  seriesId: 7,
  skipped,
  status: null,
  watched: Object.fromEntries(
    watched.map((code) => [code, { runtime: 30, watchedAt: 1 }]),
  ),
});

describe('liveWatchingTile', () => {
  it('Dept. Q: a placeholder S2 adds nothing to the line: S1 watched is 100%', () => {
    const deptQ: SeriesBase = {
      ...view(Array.from({ length: 9 }, (_, i) => `S01E0${i + 1}`)),
      seasons: [
        { airedEpisodeCount: 9, episodeCount: 9, seasonNumber: 1 },
        {
          airedEpisodeCount: 0,
          episodeCount: 1,
          placeholder: true,
          seasonNumber: 2,
        },
      ],
    };
    const tile = liveWatchingTile(TILE, deptQ);
    expect(tile.line).toEqual({ aired: 100, watched: 100 });
    expect(tile.meta).toEqual([{ kind: 'plain', text: 'Up to date' }]);
  });

  it('moves the code, what is left and the line after a mark', () => {
    const tile = liveWatchingTile(TILE, view(['S01E01', 'S01E02']));
    expect(tile.code).toBe('S01E03');
    expect(tile.meta).toEqual([{ kind: 'plain', text: '2 to go' }]);
    // S1's 4 count, 2 watched: specials and S2, still to start, never do
    expect(tile.line).toEqual({ aired: 100, watched: 50 });
  });

  it('a skipped episode is done: in the fill, not in what is left', () => {
    const tile = liveWatchingTile(TILE, view(['S01E01', 'S01E02'], ['S01E03']));
    expect(tile.code).toBe('S01E04');
    expect(tile.meta).toEqual([{ kind: 'plain', text: '1 to go' }]);
    expect(tile.line).toEqual({ aired: 100, watched: 75 });
  });

  it('is up to date with everything aired watched', () => {
    const tile = liveWatchingTile(
      TILE,
      view(['S01E01', 'S01E02', 'S01E03', 'S01E04']),
    );
    expect(tile.code).toBeNull();
    expect(tile.meta[0]?.text).toBe('Up to date');
  });

  it('keeps the airing wording', () => {
    const airing: TileView = {
      ...TILE,
      airing: true,
      meta: [{ kind: 'plain', text: '3 new · airing' }],
    };
    expect(liveWatchingTile(airing, view(['S01E01'])).meta[0]?.text).toBe(
      '3 new · airing',
    );
  });

  it('reads airing from the tile’s flag, never from its text', () => {
    // `toTileView` sets `airing` wherever it writes "new · airing"
    const unflagged: TileView = {
      ...TILE,
      meta: [{ kind: 'plain', text: '3 new · airing' }],
    };
    expect(liveWatchingTile(unflagged, view(['S01E01'])).meta[0]?.text).toBe(
      '3 to go',
    );
  });
});

describe('liveWatchingTile: Wait to binge', () => {
  const BINGE = { count: 6, date: '2026-12-18', season: 2 };
  const WAIT = { at: 1, season: 2, until: '2026-12-18' };
  const waiting = (wait: typeof WAIT | null) => ({
    ...view(['S01E01', 'S01E02', 'S01E03', 'S01E04']),
    prefs: {
      firstTrackingAnsweredAt: null,
      neverAskBefore: false,
      waitSeason: wait,
    },
  });
  const airing: TileView = {
    ...TILE,
    airing: true,
    meta: [{ kind: 'plain', text: '3 new · airing' }],
  };

  it('says what it waits for at once after B, with the day the tab read', () => {
    const live = liveWatchingTile(airing, waiting(WAIT), BINGE);
    expect(live.meta).toEqual([
      expect.objectContaining({
        kind: 'binge',
        text: 'All 6 out Fri Dec 18',
      }),
    ]);
    expect(live.code).toBeNull();
  });

  it('back to what is left on Undo, airing kept', () => {
    const waited: TileView = {
      ...airing,
      meta: [{ kind: 'binge', text: 'All 6 out Fri Dec 18' }],
      waiting: { count: 6, date: '2026-12-18' },
    };
    const live = liveWatchingTile(
      waited,
      { ...waiting(null), watched: { S01E01: { runtime: 30, watchedAt: 1 } } },
      BINGE,
    );
    expect(live.meta[0]?.text).toBe('3 new · airing');
  });

  it('keeps the server’s wait while the tab hasn’t read the binge day', () => {
    const waited: TileView = {
      ...airing,
      waiting: { count: 6, date: '2026-12-18' },
    };
    expect(
      liveWatchingTile(waited, waiting(WAIT), undefined).meta[0]?.text,
    ).toBe('All 6 out Fri Dec 18');
  });
});

describe('liveWatchingTile: a snooze', () => {
  const NOW = Date.UTC(2026, 11, 1);
  const UNTIL = Date.UTC(2027, 1, 28, 12);
  const prefs = (snoozedUntil: number | null) => ({
    ...view(['S01E01']),
    prefs: {
      firstTrackingAnsweredAt: null,
      neverAskBefore: false,
      paused: snoozedUntil === null ? null : ('snooze' as const),
      snoozedUntil,
    },
  });

  it('says when it is back at once after S, and leaves it on Back to watching', () => {
    expect(
      liveWatchingTile(TILE, prefs(UNTIL), undefined, NOW).meta.map(
        (fact) => fact.text,
      ),
    ).toEqual(['Snoozed · back Feb 28', '3 to go']);
    const snoozed: TileView = {
      ...TILE,
      on: { ...TILE.on, snoozed: true },
      snoozedUntil: UNTIL,
    };
    expect(
      liveWatchingTile(snoozed, prefs(null), undefined, NOW).meta.map(
        (fact) => fact.text,
      ),
    ).toEqual(['3 to go']);
  });

  it('keeps the server’s snooze while the store has no prefs', () => {
    const snoozed: TileView = {
      ...TILE,
      on: { ...TILE.on, snoozed: true },
      snoozedUntil: UNTIL,
    };
    expect(
      liveWatchingTile(snoozed, view(['S01E01']), undefined, NOW).meta[0]?.text,
    ).toBe('Snoozed · back Feb 28');
  });
});
