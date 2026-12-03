import { describe, expect, it } from 'vitest';

import { allOutOf, hasAiredAt, previousSeasonCount } from './aired';

/** All out by the one rule, whenever since */
const isAllOut = (...args: Parameters<typeof allOutOf>) =>
  allOutOf(...args) !== null;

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

describe('allOutOf: every counted episode out, none of the season still to come, and a sign it ended', () => {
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
    expect(isAllOut(season, now)).toBe(true);
    expect(
      isAllOut(
        {
          ...season,
          next: { airDate: '2027-01-10', episodeNumber: 1, seasonNumber: 3 },
        },
        now,
      ),
    ).toBe(true);
  });

  it('is not all out on the count alone: TMDB may list 4 of 10', () => {
    expect(isAllOut({ ...season, last: unmarked }, now)).toBe(false);
  });

  it('is all out once the show is Ended or Canceled', () => {
    for (const status of ['Ended', 'Canceled']) {
      expect(isAllOut({ ...season, last: unmarked, status }, now)).toBe(true);
    }
  });

  it('is all out when the season came out in one day', () => {
    expect(
      isAllOut({ ...season, airDate: '2026-11-20', last: unmarked }, now),
    ).toBe(true);
  });

  it('is all out at once when TMDB’s next episode is in a later season (main’s rule kept)', () => {
    expect(
      isAllOut(
        {
          ...season,
          last: unmarked,
          next: { airDate: '2027-01-10', episodeNumber: 1, seasonNumber: 3 },
        },
        now,
      ),
    ).toBe(true);
  });

  it('is not all out after quiet weeks of a mid-season break', () => {
    const onBreak = {
      ...unmarked,
      airDate: '2026-10-01',
      episodeType: 'mid-season' as const,
    };
    expect(isAllOut({ ...season, last: onBreak }, now)).toBe(false);
  });

  it('a two-episode premiere listed alone is no one-day drop', () => {
    const premiere = {
      ...season,
      airDate: '2026-11-20',
      airedCount: 2,
      episodeCount: 2,
      last: { ...unmarked, episodeNumber: 2 },
    };
    expect(isAllOut(premiere, now)).toBe(false);
    expect(
      isAllOut(
        {
          ...premiere,
          airedCount: 6,
          episodeCount: 6,
          last: { ...unmarked, episodeNumber: 6 },
        },
        now,
      ),
    ).toBe(true);
  });

  it('is all out after three weeks with nothing new', () => {
    const quiet = { ...unmarked, airDate: '2026-10-30' };
    expect(isAllOut({ ...season, last: quiet }, now)).toBe(true);
    const twentyDays = { ...unmarked, airDate: '2026-10-31' };
    expect(isAllOut({ ...season, last: twentyDays }, now)).toBe(false);
  });

  it('stays all out once a later season has aired, with no date of its own in the facts', () => {
    expect(
      isAllOut(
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
    expect(isAllOut({ ...season, last: null, status: 'Ended' }, now)).toBe(
      true,
    );
    expect(
      isAllOut(
        {
          ...season,
          last: { airDate: '2026-01-10', episodeNumber: 8, seasonNumber: 1 },
        },
        now,
      ),
    ).toBe(true);
    expect(allOutOf({ ...season, last: null }, now)).toEqual({ since: null });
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
    expect(isAllOut(cancelled, now)).toBe(true);
    // Canceled while the rest still airs: not yet
    expect(
      isAllOut(
        {
          ...cancelled,
          next: { airDate: '2026-11-27', episodeNumber: 7, seasonNumber: 2 },
        },
        now,
      ),
    ).toBe(false);
    // Returning: the count still has to be reached
    expect(isAllOut({ ...cancelled, status: 'Returning Series' }, now)).toBe(
      false,
    );
  });

  it('is still airing while fewer than its count have aired', () => {
    expect(isAllOut({ ...season, airedCount: 7 }, now)).toBe(false);
  });

  it('is still airing when TMDB’s count trails and its next episode is yet to air', () => {
    // S2 lists 8 episodes, 8 aired, E09 next week: the count is behind
    expect(
      isAllOut(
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
      isAllOut(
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
      isAllOut(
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
      isAllOut({ ...numberedOn, next: { ...finale, episodeNumber: 40 } }, now),
    ).toBe(true);
    expect(
      isAllOut(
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
      isAllOut(
        { ...season, airedCount: 0, episodeCount: 0, status: 'Ended' },
        now,
      ),
    ).toBe(false);
  });
});

describe('allOutOf: since when a season is all out', () => {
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
      allOutOf(
        { ...season, last: { ...last, episodeType: 'finale' as const } },
        now,
      ),
    ).toEqual({ since: '2026-10-30' });
  });

  it('is three weeks on when only the quiet weeks tell', () => {
    expect(allOutOf(season, now)).toEqual({ since: '2026-11-20' });
  });

  it('is null while it isn’t all out', () => {
    expect(allOutOf({ ...season, airedCount: 7 }, now)).toBeNull();
  });
});

describe('allOutOf: a season as long as the one before', () => {
  const now = Date.parse('2026-11-20T12:00:00Z');
  /** S2: 8 episodes, the last aired today, no finale mark */
  const season = {
    airDate: '2026-10-02',
    airedCount: 8,
    episodeCount: 8,
    last: { airDate: '2026-11-20', episodeNumber: 8, seasonNumber: 2 },
    next: null,
    seasonNumber: 2,
    status: 'Returning Series',
  };

  it('is all out on its last episode’s day when it lists as many as the season before', () => {
    expect(allOutOf({ ...season, previousCount: 8 }, now)).toEqual({
      since: '2026-11-20',
    });
  });

  it('is not when the counts differ (Severance: 9, then 10)', () => {
    expect(allOutOf({ ...season, previousCount: 9 }, now)).toBeNull();
  });

  it('is not while an episode of it is still to air', () => {
    expect(
      allOutOf({ ...season, airedCount: 7, previousCount: 8 }, now),
    ).toBeNull();
  });

  it('gives way to the mid-season mark: the season pauses there', () => {
    const onBreak = { ...season.last, episodeType: 'mid-season' as const };
    expect(
      allOutOf({ ...season, last: onBreak, previousCount: 8 }, now),
    ).toBeNull();
  });

  it('leaves the finale mark deciding when the counts differ', () => {
    const finale = { ...season.last, episodeType: 'finale' as const };
    expect(
      allOutOf({ ...season, last: finale, previousCount: 10 }, now),
    ).toEqual({ since: '2026-11-20' });
  });
});

describe('previousSeasonCount: the season before, to match a season’s length', () => {
  const seasons = [
    { episodeCount: 3, seasonNumber: 0 },
    { episodeCount: 10, seasonNumber: 1 },
    { episodeCount: 10, seasonNumber: 2 },
  ];

  it('is the previous regular season’s episode count', () => {
    expect(previousSeasonCount(seasons, 2)).toBe(10);
  });

  it('is nothing for a first season: specials never count', () => {
    expect(previousSeasonCount(seasons, 1)).toBeUndefined();
  });

  it('skips a placeholder season: it is never the season before anything', () => {
    const withPlaceholder = [
      ...seasons,
      { episodeCount: 1, placeholder: true, seasonNumber: 3 },
    ];
    expect(previousSeasonCount(withPlaceholder, 4)).toBe(10);
  });
});

describe('allOutOf: a placeholder season', () => {
  it('is never all out: nothing of it aired, however its count matches', () => {
    expect(
      isAllOut(
        {
          airDate: '',
          airedCount: 0,
          episodeCount: 1,
          last: { airDate: '2025-05-29', episodeNumber: 1, seasonNumber: 1 },
          next: null,
          previousCount: 1,
          seasonNumber: 2,
          status: 'Ended',
        },
        Date.parse('2026-12-03'),
      ),
    ).toBe(false);
  });
});
