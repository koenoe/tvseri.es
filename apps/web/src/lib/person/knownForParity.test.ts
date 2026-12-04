import type { Movie, PersonShow, TvSeries } from '@tvseri.es/schemas';
import { rankKnownFor } from '@tvseri.es/utils';
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import { cranston } from '../../../e2e/stub-api/fixtures/person/cranston.ts';
import { reddick } from '../../../e2e/stub-api/fixtures/person/reddick.ts';
import { buildKnownFor, toKnownForTile } from './knownFor';

/**
 * The move of Known for's ranking from the web to the API: the API's
 * answer, drawn as the web draws it, must be the tiles the web built. The
 * old side reads the items as the web read them, through JSON.
 */
const old = (
  items: ReadonlyArray<TvSeries | Movie>,
  shows: ReadonlyArray<PersonShow>,
) =>
  buildKnownFor(
    JSON.parse(JSON.stringify(items)) as ReadonlyArray<TvSeries | Movie>,
    JSON.parse(JSON.stringify(shows)) as ReadonlyArray<PersonShow>,
  );

const moved = (
  items: ReadonlyArray<TvSeries | Movie>,
  shows: ReadonlyArray<PersonShow>,
) =>
  (
    JSON.parse(JSON.stringify(rankKnownFor(items, shows))) as ReturnType<
      typeof rankKnownFor
    >
  ).map(toKnownForTile);

describe('Known for: the API ranks as the web did', () => {
  it.each([cranston, reddick])(
    '$person.name: the same five, in the same order, with the same words',
    ({ knownFor, shows }) => {
      const before = old(knownFor, shows.shows);
      expect(before).toHaveLength(5);
      expect(moved(knownFor, shows.shows)).toEqual(before);
    },
  );

  // Small pools so ids, votes and episode counts collide: ties, a show in
  // both lists, films sharing a show's id, guests, crew-only parts
  const poster = fc.constantFrom('', 'https://image.tmdb.org/p.jpg');
  const votes = fc.option(fc.constantFrom(0, 50, 900, 900, 16_000), {
    nil: undefined,
  });
  const popularity = fc.option(fc.constantFrom(0, 5, 80), { nil: undefined });
  const id = fc.integer({ max: 12, min: 1 });
  const title = fc.constantFrom('Alpha', 'Beta Show', 'Gamma');

  const series = fc.record({
    firstAirDate: fc.constantFrom('', '2008-01-20T00:00:00.000Z'),
    id,
    popularity,
    posterImage: poster,
    slug: fc.constantFrom('alpha', ''),
    title,
    voteCount: votes,
  }) as fc.Arbitrary<unknown> as fc.Arbitrary<TvSeries>;

  const film = fc.record(
    {
      id,
      popularity,
      posterImage: poster,
      releaseDate: fc.constantFrom('2015-09-12', ''),
      slug: fc.constant('film'),
      title,
      voteCount: votes,
    },
    { requiredKeys: ['id', 'posterImage', 'slug', 'title'] },
  ) as fc.Arbitrary<unknown> as fc.Arbitrary<Movie>;

  const show = fc
    .record({
      characters: fc.array(fc.constantFrom('Hal', 'Walter White', ''), {
        maxLength: 2,
      }),
      crewJobs: fc.option(
        fc.array(
          fc.record({
            episodeCount: fc.integer({ max: 9, min: 0 }),
            job: fc.constantFrom('Director', 'Writer', 'Creator', 'Producer'),
          }),
          { maxLength: 3 },
        ),
        { nil: undefined },
      ),
      episodeCount: fc.constantFrom(0, 1, 2, 5, 6, 62, 2_150),
      id,
      isCast: fc.boolean(),
      isCrew: fc.boolean(),
      isGuest: fc.boolean(),
      isVoice: fc.boolean(),
      jobs: fc.array(fc.constantFrom('Executive Producer', 'Director'), {
        maxLength: 2,
      }),
      name: title,
      popularity,
      posterImage: poster,
      role: fc.constantFrom('', 'Hal', 'Director'),
      slug: fc.constantFrom('beta-show', ''),
      voteCount: votes,
      year: fc.option(fc.constantFrom(1994, 2008), { nil: undefined }),
    })
    .map(
      ({ crewJobs, popularity, voteCount, year, ...rest }): PersonShow => ({
        ...rest,
        ...(crewJobs && { crewJobs }),
        ...(popularity !== undefined && { popularity }),
        ...(voteCount !== undefined && { voteCount }),
        ...(year !== undefined && { year }),
      }),
    );

  it('ranks any credits and known-for items the same', () => {
    fc.assert(
      fc.property(
        fc.array(fc.oneof(series, film), { maxLength: 8 }),
        fc.array(show, { maxLength: 10 }),
        (items, shows) => {
          expect(moved(items, shows)).toEqual(old(items, shows));
        },
      ),
      { numRuns: 2_000 },
    );
  });
});
