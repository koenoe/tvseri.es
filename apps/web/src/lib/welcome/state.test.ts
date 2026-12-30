import { describe, expect, it } from 'vitest';

import { welcomeStateOf } from './state';

const watching = (season: number, episode: number) =>
  welcomeStateOf({
    kind: 'watching',
    next: { episodeNumber: episode, seasonNumber: season },
    onWatchlist: false,
    seasonTotal: 10,
    seasonWatched: episode - 1,
  });

describe('welcomeStateOf', () => {
  it('is nothing for a series new to the viewer', () => {
    expect(welcomeStateOf({ kind: 'new', onWatchlist: false })).toBeNull();
  });

  it('names the previous listed episode before a gap', () => {
    expect(
      welcomeStateOf({
        episodeNumbers: [1, 3, 4],
        kind: 'watching',
        next: { episodeNumber: 3, seasonNumber: 3 },
        onWatchlist: false,
        seasonTotal: 3,
        seasonWatched: 1,
      }),
    ).toEqual({ kind: 'watching', label: 'Up to S03E01' });
  });

  it('words where the viewer is up to', () => {
    expect(watching(2, 6)).toEqual({ kind: 'watching', label: 'Up to S02E05' });
  });

  // "Just started" marks the first episode: next is the second
  it('words the first episode alone as just started', () => {
    expect(watching(1, 2)).toEqual({ kind: 'watching', label: 'Just started' });
  });

  // a season stop (the watched step's "Up to season 2"): next opens a season
  it('words a whole season as up to that season', () => {
    expect(watching(3, 1)).toEqual({ kind: 'watching', label: 'Up to S2' });
  });

  // e.g. S01E02 marked without S01E01: never "Up to S0"
  it('falls back to Watching when the next episode is still S01E01', () => {
    expect(watching(1, 1)).toEqual({ kind: 'watching', label: 'Watching' });
  });

  it('words the rest by their place', () => {
    expect(welcomeStateOf({ kind: 'finished', onWatchlist: false })).toEqual({
      kind: 'finished',
      label: 'Seen it all',
    });
    expect(
      welcomeStateOf({
        kind: 'up-to-date',
        nextAirDate: null,
        onWatchlist: false,
      }),
    ).toEqual({ kind: 'up-to-date', label: 'Up to date' });
    expect(welcomeStateOf({ kind: 'watchlist', onWatchlist: true })).toEqual({
      kind: 'watchlist',
      label: 'Watchlist',
    });
    expect(
      welcomeStateOf({
        kind: 'watching',
        next: null,
        onWatchlist: false,
        seasonTotal: null,
        seasonWatched: null,
      }),
    ).toEqual({ kind: 'watching', label: 'Watching' });
  });
});
