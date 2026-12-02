import { describe, expect, it } from 'vitest';

import { addDaysUtc } from '../time/utc';
import { bingeDayOf } from './bingeDay';

/** A season of `count` episodes, one every `every` days from Oct 16, 2026 */
const weekly = (count: number, every = 7) =>
  Array.from({ length: count }, (_, index) => ({
    airDate: addDaysUtc('2026-10-16', index * every),
    episodeNumber: index + 1,
  }));

const withFinale = <T extends Readonly<{ episodeNumber: number }>>(
  episodes: ReadonlyArray<T>,
) =>
  episodes.map((episode, index) =>
    index === episodes.length - 1
      ? { ...episode, episodeType: 'finale' as const }
      : episode,
  );

const RETURNING = { status: 'Returning Series' };

describe('bingeDayOf: the day a weekly season is all out', () => {
  it('is the finale’s day when TMDB marks the last episode the finale (Tulsa King S4: all 10 out Fri Dec 18)', () => {
    expect(bingeDayOf(withFinale(weekly(10)), RETURNING)).toEqual({
      count: 10,
      date: '2026-12-18',
    });
  });

  it('is the last episode’s day when the show has Ended or was Canceled', () => {
    expect(bingeDayOf(weekly(8), { status: 'Ended' })).toEqual({
      count: 8,
      date: '2026-12-04',
    });
  });

  it('has no date yet without a sign the last listed episode ends it (TMDB may add more)', () => {
    expect(bingeDayOf(weekly(8), RETURNING)).toEqual({ count: 8, date: null });
  });

  it('has no date yet while the last episode is undated (The Pitt S3)', () => {
    const episodes = withFinale(weekly(10)).map((episode, index) =>
      index === 9 ? { ...episode, airDate: '' } : episode,
    );
    expect(bingeDayOf(episodes, RETURNING)).toEqual({
      count: 10,
      date: null,
    });
  });

  it('keeps a premiere that drops three at once weekly', () => {
    const episodes = withFinale([
      { airDate: '2026-10-16', episodeNumber: 1 },
      { airDate: '2026-10-16', episodeNumber: 2 },
      { airDate: '2026-10-16', episodeNumber: 3 },
      ...weekly(8)
        .slice(3)
        .map((episode, index) => ({
          ...episode,
          airDate: addDaysUtc('2026-10-23', index * 7),
        })),
    ]);
    expect(bingeDayOf(episodes, RETURNING)).toEqual({
      count: 8,
      date: '2026-11-20',
    });
  });

  it('is nothing for a season out in one day: it is all out at once', () => {
    const episodes = weekly(6).map((episode) => ({
      ...episode,
      airDate: '2026-10-16',
    }));
    expect(bingeDayOf(episodes, RETURNING)).toBeNull();
  });

  it('is nothing for a single episode', () => {
    expect(bingeDayOf(withFinale(weekly(1)), RETURNING)).toBeNull();
  });

  it('is nothing for a season over 26 episodes (a long anime)', () => {
    expect(bingeDayOf(withFinale(weekly(27)), RETURNING)).toBeNull();
    expect(bingeDayOf(withFinale(weekly(26)), RETURNING)).not.toBeNull();
  });

  it('is nothing for more than two a week (a soap)', () => {
    expect(bingeDayOf(withFinale(weekly(20, 1)), RETURNING)).toBeNull();
    expect(bingeDayOf(withFinale(weekly(20, 3)), RETURNING)).toBeNull();
    // Twice a week is still a drip worth waiting out
    expect(bingeDayOf(withFinale(weekly(12, 4)), RETURNING)).not.toBeNull();
  });
});
