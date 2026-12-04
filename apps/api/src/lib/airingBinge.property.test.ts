import type { TmdbTvSeries } from '@tvseri.es/schemas';
import { airingBingeOf } from '@tvseri.es/utils';
import fc from 'fast-check';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { airingBingeAt } from '@/lib/bingeDay';
import { regularSeasonsOf, toEpisode } from '@/lib/seriesFacts/seasons';
import { normalizeTvSeries } from '@/lib/tmdb/helpers';

fc.configureGlobal({ numRuns: 2000, seed: 20261204 });

const NOW = Date.parse('2026-12-02T12:00:00Z');

const addDays = (date: string, days: number) =>
  new Date(Date.parse(`${date}T00:00:00Z`) + days * 86_400_000)
    .toISOString()
    .slice(0, 10);

/** Air dates around now: long past, this season's weeks, ahead, none */
const date = fc.oneof(
  fc.constantFrom<string | null>('2020-01-01', '', null),
  fc.integer({ max: 60, min: -80 }).map((days) => addDays('2026-12-02', days)),
);

/** An episode TMDB names as the last or next: any regular season, or a special */
const namedEpisode = (counts: ReadonlyArray<number>) =>
  fc
    .record({
      airDate: date,
      episode: fc.integer({ max: 14, min: 1 }),
      finale: fc.boolean(),
      pick: fc.nat(),
      special: fc.boolean(),
    })
    .map(({ airDate, episode, finale, pick, special }) => {
      const index = pick % counts.length;
      return {
        air_date: airDate,
        episode_number: special
          ? episode
          : Math.min(episode, counts[index] ?? 1),
        ...(finale && { episode_type: 'finale' }),
        id: pick,
        name: 'Episode',
        season_number: special ? 0 : index + 1,
      };
    });

/** A show's details as TMDB answers them, mostly mid-season */
const tmdbShow = fc
  .record({
    counts: fc.array(fc.integer({ max: 12, min: 1 }), {
      maxLength: 3,
      minLength: 1,
    }),
    dates: fc.array(date, { maxLength: 3, minLength: 3 }),
    specials: fc.boolean(),
    status: fc.constantFrom(
      'Returning Series',
      'Ended',
      'Canceled',
      'In Production',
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

/** The airing season's episodes: weekly, daily or all at once, maybe a finale */
const seasonEpisodes = fc
  .record({
    count: fc.integer({ max: 12, min: 1 }),
    finale: fc.boolean(),
    gap: fc.constantFrom(0, 1, 7),
    start: fc.integer({ max: 30, min: -80 }),
  })
  .map(({ count, finale, gap, start }) =>
    Array.from({ length: count }, (_, index) => ({
      airDate: addDays('2026-12-02', start + index * gap),
      episodeNumber: index + 1,
      ...(finale && index === count - 1 && { episodeType: 'finale' as const }),
    })),
  );

type Episodes = Parameters<typeof airingBingeOf>[1];

/** The binge on the series answer, built at NOW */
const fromAnswer = (show: TmdbTvSeries, episodes: Episodes) => {
  vi.useFakeTimers({ now: NOW, toFake: ['Date'] });
  const answer = normalizeTvSeries(show);
  vi.useRealTimers();
  return airingBingeOf(answer, episodes, NOW);
};

/** The binge from the show's facts (`airingBingeAt`), read at NOW */
const fromFacts = (show: TmdbTvSeries, episodes: Episodes) =>
  airingBingeAt(
    {
      id: 1,
      lastEpisodeToAir: toEpisode(show.last_episode_to_air),
      nextEpisodeToAir: toEpisode(show.next_episode_to_air),
      seasons: regularSeasonsOf(show),
      status: show.status ?? 'Ended',
    },
    episodes,
    NOW,
  );

afterEach(() => {
  vi.useRealTimers();
});

describe('the airing binge: read from the facts as from the series answer', () => {
  it('is the same for a show whose last and next episodes are regular', () => {
    fc.assert(
      fc.property(tmdbShow, seasonEpisodes, (show, episodes) => {
        // The facts leave a special out of the last and next episodes
        fc.pre(
          show.last_episode_to_air?.season_number !== 0 &&
            show.next_episode_to_air?.season_number !== 0,
        );
        expect(fromFacts(show, episodes)).toEqual(fromAnswer(show, episodes));
      }),
    );
  });

  it('is a binge often enough for the comparison to mean something', () => {
    const binges = fc
      .sample(fc.tuple(tmdbShow, seasonEpisodes), 2000)
      .filter(([show, episodes]) => fromFacts(show, episodes) !== null);
    expect(binges.length).toBeGreaterThan(100);
  });
});
