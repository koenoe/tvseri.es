import { describe, expect, it } from 'vitest';

import { allOutDay, hasAiredAt, isSeasonFullyAired } from './aired';

describe('hasAiredAt: an episode counts as aired from the start of its UTC air day', () => {
  const day = '2026-11-19';
  const midnight = Date.parse('2026-11-19T00:00:00Z');

  it('is aired from midnight UTC of its air date', () => {
    expect(hasAiredAt(day, midnight)).toBe(true);
    expect(hasAiredAt(day, midnight + 60_000)).toBe(true);
  });

  it('is not aired the moment before', () => {
    expect(hasAiredAt(day, midnight - 1)).toBe(false);
  });

  it('reads the API’s ISO air dates by their day', () => {
    expect(hasAiredAt('2026-11-19T00:00:00.000Z', midnight)).toBe(true);
    expect(hasAiredAt('2026-11-19T00:00:00.000Z', midnight - 1)).toBe(false);
  });

  it('never counts an episode without a date', () => {
    expect(hasAiredAt('', midnight)).toBe(false);
    expect(hasAiredAt(null, midnight)).toBe(false);
    expect(hasAiredAt(undefined, midnight)).toBe(false);
    expect(hasAiredAt('not a date', midnight)).toBe(false);
  });
});

describe('isSeasonFullyAired: every counted episode out, none of the season still to come, and a sign it ended', () => {
  const now = Date.parse('2026-11-20T12:00:00Z');
  /** S2: 8 episodes from Oct 2, its last (E08) aired Nov 20, a finale */
  const finale = {
    airDate: '2026-11-20',
    episodeNumber: 8,
    episodeType: 'finale' as const,
    seasonNumber: 2,
  };
  const season = {
    airDate: '2026-10-02',
    airedCount: 8,
    episodeCount: 8,
    last: finale,
    next: null,
    seasonNumber: 2,
    status: 'Returning Series',
  };
  const { episodeType: _, ...unmarked } = finale;

  it('is fully aired when its count has aired and its last is marked the finale', () => {
    expect(isSeasonFullyAired(season, now)).toBe(true);
    expect(
      isSeasonFullyAired(
        {
          ...season,
          next: { airDate: '2027-01-10', episodeNumber: 1, seasonNumber: 3 },
        },
        now,
      ),
    ).toBe(true);
  });

  it('is not all out on the count alone: TMDB may list 4 of 10', () => {
    expect(isSeasonFullyAired({ ...season, last: unmarked }, now)).toBe(false);
  });

  it('is all out once the show is Ended or Canceled', () => {
    for (const status of ['Ended', 'Canceled']) {
      expect(
        isSeasonFullyAired({ ...season, last: unmarked, status }, now),
      ).toBe(true);
    }
  });

  it('is all out when the season came out in one day', () => {
    expect(
      isSeasonFullyAired(
        { ...season, airDate: '2026-11-20', last: unmarked },
        now,
      ),
    ).toBe(true);
  });

  it('is all out after three weeks with nothing new', () => {
    const quiet = { ...unmarked, airDate: '2026-10-30' };
    expect(isSeasonFullyAired({ ...season, last: quiet }, now)).toBe(true);
    const twentyDays = { ...unmarked, airDate: '2026-10-31' };
    expect(isSeasonFullyAired({ ...season, last: twentyDays }, now)).toBe(
      false,
    );
  });

  it('stays all out once a later season has aired, with no date of its own in the facts', () => {
    expect(
      isSeasonFullyAired(
        {
          ...season,
          last: { airDate: '2026-11-13', episodeNumber: 3, seasonNumber: 3 },
          next: { airDate: '2026-11-27', episodeNumber: 4, seasonNumber: 3 },
        },
        now,
      ),
    ).toBe(true);
  });

  it('trusts the aired count when the facts date no episode of it (a special last, TMDB stuck on an earlier season)', () => {
    // The aired count reached its count only by a later season starting or
    // the show ending (`airedBySeason`'s floor): signs both
    expect(
      isSeasonFullyAired({ ...season, last: null, status: 'Ended' }, now),
    ).toBe(true);
    expect(
      isSeasonFullyAired(
        {
          ...season,
          last: { airDate: '2026-01-10', episodeNumber: 8, seasonNumber: 1 },
        },
        now,
      ),
    ).toBe(true);
    expect(allOutDay({ ...season, last: null }, now)).toBe('');
  });

  it('is all out when a Canceled show will air no more of it, its count never reached', () => {
    // TMDB announced 8, 6 aired, the show was cancelled: nothing is coming
    const sixth = { ...unmarked, airDate: '2026-11-06', episodeNumber: 6 };
    const cancelled = {
      ...season,
      airedCount: 6,
      last: sixth,
      status: 'Canceled',
    };
    expect(isSeasonFullyAired(cancelled, now)).toBe(true);
    // Canceled while the rest still airs: not yet
    expect(
      isSeasonFullyAired(
        {
          ...cancelled,
          next: { airDate: '2026-11-27', episodeNumber: 7, seasonNumber: 2 },
        },
        now,
      ),
    ).toBe(false);
    // Returning: the count still has to be reached
    expect(
      isSeasonFullyAired({ ...cancelled, status: 'Returning Series' }, now),
    ).toBe(false);
  });

  it('is still airing while fewer than its count have aired', () => {
    expect(isSeasonFullyAired({ ...season, airedCount: 7 }, now)).toBe(false);
  });

  it('is still airing when TMDB’s count trails and its next episode is yet to air', () => {
    // S2 lists 8 episodes, 8 aired, E09 next week: the count is behind
    expect(
      isSeasonFullyAired(
        {
          ...season,
          next: { airDate: '2026-11-27', episodeNumber: 9, seasonNumber: 2 },
        },
        now,
      ),
    ).toBe(false);
  });

  it('is still airing when an episode past its count has aired', () => {
    expect(
      isSeasonFullyAired(
        {
          ...season,
          next: { airDate: '2026-11-20', episodeNumber: 9, seasonNumber: 2 },
        },
        now,
      ),
    ).toBe(false);
  });

  it('is fully aired on its finale’s day, while TMDB still lists the finale as next', () => {
    expect(
      isSeasonFullyAired(
        {
          ...season,
          last: { ...unmarked, airDate: '2026-11-13', episodeNumber: 7 },
          next: finale,
        },
        now,
      ),
    ).toBe(true);
  });

  it('reads the finale by the season’s own numbers when TMDB numbers on', () => {
    // S2 runs E33…E40
    const numberedOn = { ...season, firstEpisodeNumber: 33 };
    expect(
      isSeasonFullyAired(
        { ...numberedOn, next: { ...finale, episodeNumber: 40 } },
        now,
      ),
    ).toBe(true);
    expect(
      isSeasonFullyAired(
        {
          ...numberedOn,
          next: { airDate: '2026-11-27', episodeNumber: 41, seasonNumber: 2 },
        },
        now,
      ),
    ).toBe(false);
  });

  it('is never fully aired without a count', () => {
    expect(
      isSeasonFullyAired(
        { ...season, airedCount: 0, episodeCount: 0, status: 'Ended' },
        now,
      ),
    ).toBe(false);
  });
});

describe('allOutDay: the day a season counts as all out', () => {
  const now = Date.parse('2026-11-20T12:00:00Z');
  const last = { airDate: '2026-10-30', episodeNumber: 8, seasonNumber: 2 };
  const season = {
    airDate: '2026-10-02',
    airedCount: 8,
    episodeCount: 8,
    last,
    next: null,
    seasonNumber: 2,
    status: 'Returning Series',
  };

  it('is the last episode’s day with a sign on that day', () => {
    expect(
      allOutDay(
        { ...season, last: { ...last, episodeType: 'finale' as const } },
        now,
      ),
    ).toBe('2026-10-30');
  });

  it('is three weeks on when only the quiet weeks tell', () => {
    expect(allOutDay(season, now)).toBe('2026-11-20');
  });

  it('is null while it isn’t all out', () => {
    expect(allOutDay({ ...season, airedCount: 7 }, now)).toBeNull();
  });
});
