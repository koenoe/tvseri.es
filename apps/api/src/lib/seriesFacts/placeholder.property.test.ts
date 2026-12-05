import type { TmdbTvSeries } from '@tvseri.es/schemas';
import { listedSeasonsAt } from '@tvseri.es/utils';
import fc from 'fast-check';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { normalizeTvSeries } from '@/lib/tmdb/helpers';

import { regularSeasonsOf, toEpisode } from './seasons';

fc.configureGlobal({ numRuns: 1000, seed: 20261204 });

const STAMPED = Date.parse('2026-06-01T12:00:00Z');

/** TMDB's dates: past, the stamp day, days after it, far ahead, none */
const date = fc.constantFrom<string | null>(
  '2020-01-01',
  '2026-06-01',
  '2026-06-02',
  '2026-06-05',
  '2027-01-01',
  '',
  null,
);

/** An episode TMDB names as the last or next: any regular season, or a special */
const namedEpisode = (counts: ReadonlyArray<number>) =>
  fc
    .record({
      airDate: date,
      episode: fc.integer({ max: 40, min: 1 }),
      pick: fc.nat(),
      special: fc.boolean(),
    })
    .map(({ airDate, episode, pick, special }) => {
      const index = pick % counts.length;
      return {
        air_date: airDate,
        episode_number: special
          ? episode
          : Math.min(episode, (counts[index] ?? 1) + 2),
        id: pick,
        name: 'Episode',
        season_number: special ? 0 : index + 1,
      };
    });

/** A show's details as TMDB answers them: dated or undated seasons, any status */
const tmdbShow = fc
  .record({
    counts: fc.array(fc.integer({ max: 12, min: 1 }), {
      maxLength: 4,
      minLength: 1,
    }),
    dates: fc.array(date, { maxLength: 4, minLength: 4 }),
    specials: fc.boolean(),
    status: fc.constantFrom(
      'Returning Series',
      'Ended',
      'Canceled',
      'In Production',
      'Planned',
    ),
  })
  .chain(({ counts, dates, specials, status }) =>
    fc
      .record({
        last: fc.option(namedEpisode(counts)),
        next: fc.option(namedEpisode(counts)),
      })
      .map(
        ({ last, next }) =>
          ({
            id: 1,
            last_episode_to_air: last,
            name: 'Show',
            next_episode_to_air: next,
            seasons: [
              ...(specials
                ? [
                    {
                      air_date: '2020-01-01',
                      episode_count: 2,
                      id: 0,
                      name: 'Specials',
                      season_number: 0,
                    },
                  ]
                : []),
              ...counts.map((count, index) => ({
                air_date: dates[index] ?? null,
                episode_count: count,
                id: index + 1,
                name: `Season ${index + 1}`,
                season_number: index + 1,
              })),
            ],
            status,
          }) as unknown as TmdbTvSeries,
      ),
  );

/** The series answer's flags, stamped when the answer was built */
const answerFlags = (show: TmdbTvSeries, stampedAt: number) => {
  vi.useFakeTimers({ now: stampedAt, toFake: ['Date'] });
  const series = normalizeTvSeries(show);
  vi.useRealTimers();
  return Object.fromEntries(
    (series.seasons ?? []).map((season) => [
      season.seasonNumber,
      season.placeholder === true,
    ]),
  );
};

/** The facts' flags (`listedSeasonsAt`), read at `now` */
const factsFlags = (show: TmdbTvSeries, now: number) =>
  Object.fromEntries(
    listedSeasonsAt(
      {
        lastEpisodeToAir: toEpisode(show.last_episode_to_air),
        nextEpisodeToAir: toEpisode(show.next_episode_to_air),
        seasons: regularSeasonsOf(show),
        status: show.status ?? 'Ended',
      },
      now,
    ).map((season) => [season.seasonNumber, season.placeholder]),
  );

afterEach(() => {
  vi.useRealTimers();
});

describe('the placeholder flag: the series answer and the facts agree', () => {
  it('when both are read at the same instant', () => {
    fc.assert(
      fc.property(tmdbShow, (show) => {
        expect(answerFlags(show, STAMPED)).toEqual(factsFlags(show, STAMPED));
      }),
    );
  });

  it('while the answer is cached (a day and its stale hours)', () => {
    // An undated season's aired count never moves with the clock, so the
    // flag a cached answer carries holds for as long as it is served
    fc.assert(
      fc.property(
        tmdbShow,
        fc.integer({ max: 30 * 3_600_000, min: 0 }),
        (show, age) => {
          expect(answerFlags(show, STAMPED)).toEqual(
            factsFlags(show, STAMPED + age),
          );
        },
      ),
    );
  });
});
