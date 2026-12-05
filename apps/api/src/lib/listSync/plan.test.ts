import type { SeriesFacts } from '@tvseri.es/schemas';
import { describe, expect, it } from 'vitest';

import { cannotPlace, fromFacts, planOf } from './plan';

const tvSeries = {
  id: 7,
  nextEpisodeToAir: null,
  numberOfAiredEpisodes: 4,
  posterPath: '/p.jpg',
  seasons: [
    { firstEpisodeNumber: 1, numberOfAiredEpisodes: 2, seasonNumber: 1 },
    { firstEpisodeNumber: 1, numberOfAiredEpisodes: 2, seasonNumber: 2 },
  ],
  slug: 'show-7',
  status: 'Returning Series',
  title: 'Show 7',
} as const;

const watch = (seasonNumber: number, episodeNumber: number, at: number) => ({
  episodeNumber,
  seasonNumber,
  watchedAt: at,
});

const summary = (
  items: ReadonlyArray<ReturnType<typeof watch>>,
): Parameters<typeof planOf>[0]['watched'] => {
  const regular = items.filter((item) => item.seasonNumber > 0);
  return {
    items,
    regularCodes: regular.map(
      (item) =>
        `S${String(item.seasonNumber).padStart(2, '0')}E${String(item.episodeNumber).padStart(2, '0')}`,
    ),
    regularCount: regular.length,
  };
};

const allFour = summary([
  watch(1, 1, 100),
  watch(1, 2, 200),
  watch(2, 1, 300),
  watch(2, 2, 400),
]);

describe('planOf: a show’s plan from what its writer read', () => {
  it('caught up on a running series: watched, not over, placed at its last watch', () => {
    expect(planOf({ skipped: [], tvSeries, watched: allFour })).toEqual({
      lastWatchedAt: 400,
      over: false,
      regularCount: 4,
      state: 'watched',
      tvSeries,
    });
  });

  it('caught up on a series that has ended: over', () => {
    const ended = { ...tvSeries, status: 'Ended' } as const;
    expect(
      planOf({ skipped: [], tvSeries: ended, watched: allFour })?.over,
    ).toBe(true);
  });

  it('an aired episode open: in progress; a skip closes it', () => {
    const three = summary([
      watch(1, 1, 100),
      watch(1, 2, 200),
      watch(2, 1, 300),
    ]);
    expect(planOf({ skipped: [], tvSeries, watched: three })?.state).toBe(
      'in_progress',
    );
    expect(
      planOf({ skipped: ['S02E02'], tvSeries, watched: three })?.state,
    ).toBe('watched');
  });

  it('a special never counts, and never moves its place', () => {
    const plan = planOf({
      skipped: [],
      tvSeries,
      watched: summary([watch(1, 1, 100), watch(0, 1, 900)]),
    });
    expect(plan?.state).toBe('in_progress');
    expect(plan?.lastWatchedAt).toBe(100);
    expect(plan?.regularCount).toBe(1);
  });

  it('nothing regular watched: none', () => {
    expect(planOf({ skipped: [], tvSeries, watched: summary([]) })?.state).toBe(
      'none',
    );
  });

  it('without its seasons: no plan (the aired episodes are unknown)', () => {
    const { seasons: _, ...withoutSeasons } = tvSeries;
    expect(
      planOf({ skipped: [], tvSeries: withoutSeasons, watched: allFour }),
    ).toBeNull();
  });
});

describe('cannotPlace', () => {
  it('regular episodes watched but nothing aired: the plan can’t place the show', () => {
    const nothingAired = {
      ...tvSeries,
      numberOfAiredEpisodes: 0,
      seasons: [
        { firstEpisodeNumber: 1, numberOfAiredEpisodes: 0, seasonNumber: 1 },
      ],
    };
    const plan = planOf({
      skipped: [],
      tvSeries: nothingAired,
      watched: summary([watch(1, 1, 100)]),
    });
    expect(plan?.state).toBe('none');
    expect(plan && cannotPlace(plan)).toBe(true);
  });

  it('nothing watched, or a placed state: it can', () => {
    const none = planOf({ skipped: [], tvSeries, watched: summary([]) });
    const watched = planOf({ skipped: [], tvSeries, watched: allFour });
    expect(none && cannotPlace(none)).toBe(false);
    expect(watched && cannotPlace(watched)).toBe(false);
  });
});

const facts: SeriesFacts = {
  backdropPath: null,
  episodeRuntime: 50,
  firstAirDate: '2020-01-01',
  genreIds: [18],
  id: 9,
  imdbId: null,
  lastAirDate: '2025-01-08',
  lastEpisodeToAir: {
    airDate: '2025-01-08',
    episodeNumber: 2,
    runtime: 50,
    seasonNumber: 2,
  },
  networks: [],
  nextEpisodeToAir: {
    airDate: '2025-01-15',
    episodeNumber: 3,
    runtime: 50,
    seasonNumber: 2,
  },
  numberOfEpisodes: 18,
  originalLanguage: 'en',
  originCountries: ['GB'],
  popularity: 1,
  posterPath: null,
  seasons: [
    { airDate: '2020-01-01', episodeCount: 8, seasonNumber: 1 },
    { airDate: '2025-01-01', episodeCount: 10, seasonNumber: 2 },
  ],
  slug: 'show-9',
  status: 'Returning Series',
  title: 'Show 9',
  totalRuntime: 900,
  type: 'Scripted',
  voteAverage: 8,
  voteCount: 100,
};

describe('fromFacts: placing a show from its stored facts', () => {
  it('counts what has aired by `now`, per season', () => {
    expect(fromFacts(facts, Date.parse('2025-01-10'))).toEqual({
      id: 9,
      nextEpisodeToAir: facts.nextEpisodeToAir,
      numberOfAiredEpisodes: 10,
      posterPath: '',
      seasons: [
        {
          firstEpisodeNumber: undefined,
          numberOfAiredEpisodes: 8,
          seasonNumber: 1,
        },
        {
          firstEpisodeNumber: undefined,
          numberOfAiredEpisodes: 2,
          seasonNumber: 2,
        },
      ],
      slug: 'show-9',
      status: 'Returning Series',
      title: 'Show 9',
    });
  });

  it('a later `now` counts the next episode once it has aired', () => {
    expect(
      fromFacts(facts, Date.parse('2025-01-20')).numberOfAiredEpisodes,
    ).toBe(11);
  });
});
