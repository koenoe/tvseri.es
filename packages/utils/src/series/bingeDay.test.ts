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
  it('is the last episode’s day when the season lists as many as the one before, all dated (Dexter: Resurrection S2: all 10 out)', () => {
    expect(bingeDayOf(weekly(10), { ...RETURNING, previousCount: 10 })).toEqual(
      { count: 10, date: '2026-12-18' },
    );
  });

  it('has no date yet when the counts differ (Severance: 9, then 10)', () => {
    expect(bingeDayOf(weekly(10), { ...RETURNING, previousCount: 9 })).toEqual({
      count: 10,
      date: null,
    });
  });

  it('has no date yet on a matching count with an episode undated', () => {
    const episodes = weekly(10).map((episode, index) =>
      index === 4 ? { ...episode, airDate: '' } : episode,
    );
    expect(bingeDayOf(episodes, { ...RETURNING, previousCount: 10 })).toEqual({
      count: 10,
      date: null,
    });
  });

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
    expect(bingeDayOf(withFinale(weekly(20, 2)), RETURNING)).toBeNull();
  });

  it('keeps twice a week, Mon and Thu, a drip worth waiting out', () => {
    // Mondays and Thursdays from Mon Oct 12: 3 and 4 days apart
    const monThu = withFinale(
      Array.from({ length: 12 }, (_, index) => ({
        airDate: addDaysUtc(
          '2026-10-12',
          Math.floor(index / 2) * 7 + (index % 2) * 3,
        ),
        episodeNumber: index + 1,
      })),
    );
    expect(bingeDayOf(monThu, RETURNING)).toEqual({
      count: 12,
      date: '2026-11-19',
    });
  });

  it('a season in a few drops says how many parts', () => {
    const drops = withFinale(
      Array.from({ length: 8 }, (_, index) => ({
        airDate: ['2026-11-01', '2026-11-29', '2026-12-27'][
          Math.min(2, Math.floor(index / 3))
        ] as string,
        episodeNumber: index + 1,
      })),
    );
    expect(bingeDayOf(drops, RETURNING)).toEqual({
      count: 8,
      date: '2026-12-27',
      parts: 3,
    });
  });
});
