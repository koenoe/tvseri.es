import { describe, expect, it } from 'vitest';

import { looksWatched, type ShowPlay } from './looksWatched';

const HOUR = 3_600_000;

const play = (
  key: string,
  seasonNumber: number,
  episodeNumber: number,
  watchedAt: number,
  finished = false,
): ShowPlay => ({ episodeNumber, finished, key, seasonNumber, watchedAt });

describe('looksWatched', () => {
  it('suggests an unfinished episode once a later one was started after it (the plane case)', () => {
    // S2E2 paused at 9:27 online, finished offline; S2E3 paused days later
    const plays = [play('e3', 2, 3, 100 * HOUR), play('e2', 2, 2, 10 * HOUR)];
    expect(looksWatched(plays)).toEqual([
      { after: { episodeNumber: 3, seasonNumber: 2 }, key: 'e2' },
    ]);
  });

  it('takes a finished later play as well as an unfinished one', () => {
    expect(
      looksWatched([play('e5', 1, 5, 2 * HOUR, true), play('e4', 1, 4, HOUR)]),
    ).toEqual([{ after: { episodeNumber: 5, seasonNumber: 1 }, key: 'e4' }]);
  });

  it('names the nearest later episode played after it', () => {
    const plays = [
      play('e6', 1, 6, 5 * HOUR),
      play('e3', 1, 3, 4 * HOUR, true),
      play('e2', 1, 2, HOUR),
    ];
    expect(looksWatched(plays)).toEqual([
      { after: { episodeNumber: 3, seasonNumber: 1 }, key: 'e2' },
    ]);
  });

  it('counts a later season as later', () => {
    expect(
      looksWatched([play('s3e1', 3, 1, 2 * HOUR), play('s2e8', 2, 8, HOUR)]),
    ).toEqual([{ after: { episodeNumber: 1, seasonNumber: 3 }, key: 's2e8' }]);
  });

  it('suggests nothing when the later episode was played before it (gone back to it)', () => {
    expect(
      looksWatched([play('e2', 1, 2, 2 * HOUR), play('e3', 1, 3, HOUR)]),
    ).toEqual([]);
  });

  it('suggests nothing at the same moment, for an earlier episode, or for the last one played', () => {
    expect(
      looksWatched([play('e3', 1, 3, HOUR), play('e2', 1, 2, HOUR)]),
    ).toEqual([]);
    expect(
      looksWatched([play('e1', 1, 1, 2 * HOUR), play('e2', 1, 2, HOUR)]),
    ).toEqual([]);
    expect(looksWatched([play('e2', 1, 2, HOUR)])).toEqual([]);
  });

  it('leaves specials out on both sides', () => {
    expect(
      looksWatched([play('sp', 0, 1, 2 * HOUR), play('e2', 1, 2, HOUR)]),
    ).toEqual([]);
    expect(
      looksWatched([play('e5', 1, 5, 2 * HOUR), play('sp', 0, 3, HOUR)]),
    ).toEqual([]);
  });

  it('never suggests a finished play, nor an episode finished in another play', () => {
    expect(
      looksWatched([
        play('e3', 1, 3, 3 * HOUR),
        play('e2-again', 1, 2, 2 * HOUR, true),
        play('e2', 1, 2, HOUR),
      ]),
    ).toEqual([]);
  });
});
