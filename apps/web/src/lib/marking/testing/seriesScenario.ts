import type { EpisodeCode } from '@tvseri.es/schemas';
import {
  episodeCode,
  type SeriesFacts,
  type SeriesPrefs,
} from '@tvseri.es/schemas';
import { airedEpisodesAt, airingSeasonOf, isOver } from '@tvseri.es/utils';
import fc from 'fast-check';
import { nextEpisode } from '../progress';
import type { MarkingOp, SeasonInfo, SeriesBase, WatchRecord } from '../types';

/*
 * One series as both sides of marking-51 see it (`prediction.property.test.ts`):
 * TMDB's facts with seasons and dates around now, the series answer's
 * seasons the store keeps (aired counts from the same facts at the same
 * instant), the viewer's marks and prefs, and one press.
 */

export const NOW = Date.UTC(2026, 10, 30, 21);
const DAY = 86_400_000;
export const SERIES_ID = 7;
const dayAt = (offset: number) =>
  new Date(NOW + offset * DAY).toISOString().slice(0, 10);

type Ref = Readonly<{ seasonNumber: number; episodeNumber: number }>;

/** Up to three regular seasons, numbered from 1 or on across seasons */
const seasonsArb = fc
  .record({
    counts: fc.array(fc.integer({ max: 6, min: 1 }), {
      maxLength: 3,
      minLength: 1,
    }),
    numberedOn: fc.boolean(),
    starts: fc.array(
      fc.option(fc.integer({ max: 60, min: -500 }), { nil: undefined }),
      { maxLength: 3, minLength: 3 },
    ),
  })
  .map(({ counts, numberedOn, starts }) => {
    let first = 1;
    return counts.map((episodeCount, index) => {
      const start = starts[index];
      const season = {
        airDate: start === undefined ? '' : dayAt(start + index * 120),
        episodeCount,
        seasonNumber: index + 1,
        ...(numberedOn && index > 0 ? { firstEpisodeNumber: first } : {}),
      };
      first += episodeCount;
      return season;
    });
  });

const refsOf = (seasons: SeriesFacts['seasons']): ReadonlyArray<Ref> =>
  seasons.flatMap((season) =>
    Array.from({ length: season.episodeCount }, (_, index) => ({
      episodeNumber: (season.firstEpisodeNumber ?? 1) + index,
      seasonNumber: season.seasonNumber,
    })),
  );

/** TMDB's facts: its last and next episode with dates around now */
const factsArb = seasonsArb.chain((seasons) => {
  const refs = refsOf(seasons);
  const episode = (min: number, max: number) =>
    fc.record({
      airDate: fc.integer({ max, min }).map(dayAt),
      episodeType: fc.constantFrom(
        'finale' as const,
        'mid-season' as const,
        undefined,
      ),
      ref: fc.constantFrom(...refs),
      runtime: fc.option(fc.integer({ max: 60, min: 20 }), { nil: null }),
    });
  return fc
    .record({
      episodeRuntime: fc.option(fc.integer({ max: 60, min: 20 }), {
        nil: null,
      }),
      last: fc.option(episode(-200, 0), { nil: null }),
      next: fc.option(episode(-2, 40), { nil: null }),
      status: fc.constantFrom(
        'Returning Series',
        'Ended',
        'Canceled',
        'In Production',
      ),
    })
    .map(({ episodeRuntime, last, next, status }): SeriesFacts => {
      const toEpisode = (
        picked: NonNullable<typeof last>,
      ): NonNullable<SeriesFacts['lastEpisodeToAir']> => ({
        airDate: picked.airDate,
        episodeNumber: picked.ref.episodeNumber,
        episodeType: picked.episodeType,
        runtime: picked.runtime,
        seasonNumber: picked.ref.seasonNumber,
      });
      return {
        backdropPath: null,
        episodeRuntime,
        firstAirDate: seasons[0]?.airDate ?? '',
        genreIds: [],
        id: SERIES_ID,
        imdbId: null,
        lastAirDate: last?.airDate ?? '',
        lastEpisodeToAir: last ? toEpisode(last) : null,
        networks: [],
        nextEpisodeToAir: next ? toEpisode(next) : null,
        numberOfEpisodes: refs.length,
        originalLanguage: 'en',
        originCountries: [],
        popularity: 1,
        posterPath: '/p.jpg',
        seasons,
        slug: 'show',
        status,
        title: 'Show',
        totalRuntime: null,
        type: null,
        voteAverage: 0,
        voteCount: 0,
      };
    });
});

/** The series answer's seasons as the store keeps them, specials last */
const seasonInfoOf = (
  facts: SeriesFacts,
  specials: number,
): ReadonlyArray<SeasonInfo> => {
  const aired = airedEpisodesAt(facts, NOW).bySeason;
  return [
    ...facts.seasons.map(
      (season): SeasonInfo => ({
        airedEpisodeCount: aired[season.seasonNumber] ?? 0,
        episodeCount: season.episodeCount,
        seasonNumber: season.seasonNumber,
        ...(season.firstEpisodeNumber === undefined
          ? {}
          : { firstEpisodeNumber: season.firstEpisodeNumber }),
      }),
    ),
    ...(specials > 0
      ? [
          {
            airedEpisodeCount: specials,
            episodeCount: specials,
            seasonNumber: 0,
          },
        ]
      : []),
  ];
};

const recordArb: fc.Arbitrary<WatchRecord> = fc.record(
  {
    dateUnknown: fc.constant(true as const),
    runtime: fc.integer({ max: 60, min: 0 }),
    watchedAt: fc.integer({ max: NOW - 3_600_000, min: NOW - 400 * DAY }),
  },
  { requiredKeys: ['runtime', 'watchedAt'] },
);

type Prefs = Pick<
  SeriesPrefs,
  'paused' | 'pausedAt' | 'skipped' | 'snoozedUntil' | 'waitSeason'
>;

export const scenarioArb = factsArb.chain((facts) => {
  const specials = fc.integer({ max: 2, min: 0 });
  return specials.chain((specialCount) => {
    const seasons = seasonInfoOf(facts, specialCount);
    const codes = [
      ...refsOf(facts.seasons),
      ...Array.from({ length: specialCount }, (_, index) => ({
        episodeNumber: index + 1,
        seasonNumber: 0,
      })),
    ].map((ref) => episodeCode(ref) as EpisodeCode);
    const airedCodes = seasons.flatMap((season) =>
      Array.from(
        { length: season.airedEpisodeCount },
        (_, index) =>
          episodeCode({
            episodeNumber: (season.firstEpisodeNumber ?? 1) + index,
            seasonNumber: season.seasonNumber,
          }) as EpisodeCode,
      ),
    );
    const airing = airingSeasonOf(facts);
    const marks = fc.record({
      facts: fc.constant(facts),
      listed: fc.boolean(),
      prefs: fc.record({
        paused: fc.oneof(
          { arbitrary: fc.constant(null), weight: 3 },
          fc.constantFrom('keep' as const, 'snooze' as const, 'stop' as const),
        ),
        pausedAt: fc.option(fc.integer({ max: NOW, min: NOW - 400 * DAY }), {
          nil: null,
        }),
        snoozedUntil: fc.option(
          fc.integer({ max: NOW + 30 * DAY, min: NOW - 30 * DAY }),
          { nil: null },
        ),
        // the airing season only: the one binge the tab can know
        waitSeason:
          airing === null
            ? fc.constant(null)
            : fc.oneof(
                { arbitrary: fc.constant(null), weight: 3 },
                fc.record({
                  at: fc.integer({ max: NOW - DAY, min: NOW - 200 * DAY }),
                  season: fc.constant(airing),
                  until: fc.option(
                    fc.integer({ max: 60, min: -30 }).map(dayAt),
                    { nil: null },
                  ),
                }),
              ),
      }),
      seasons: fc.constant(seasons),
      skipped: fc.uniqueArray(fc.constantFrom(...codes), { maxLength: 4 }),
      watched: fc
        .tuple(
          // watched in order up to somewhere, as most viewers do
          fc.integer({ max: airedCodes.length, min: 0 }),
          recordArb,
          fc.dictionary(fc.constantFrom(...codes), recordArb, { maxKeys: 4 }),
        )
        .map(([upTo, record, others]) => ({
          ...Object.fromEntries(
            airedCodes.slice(0, upTo).map((code) => [code, record]),
          ),
          ...others,
        })),
    });
    return marks.chain((scenario) => {
      // the press: often on the next episode, as Up next's and the eye's are
      const next = nextEpisode(viewOf(scenario));
      const target = fc.oneof(
        ...(next ? [fc.constant(episodeCode(next) as EpisodeCode)] : []),
        fc.constantFrom(...codes),
      );
      const press: fc.Arbitrary<MarkingOp> = fc
        .tuple(
          fc.constantFrom(
            'mark' as const,
            'unmark' as const,
            'skip' as const,
            'unskip' as const,
          ),
          target,
        )
        // the web sends a mark of an aired episode only ("Just now" here)
        .filter(([kind, code]) => kind !== 'mark' || airedCodes.includes(code))
        .map(
          ([kind, code]): MarkingOp =>
            kind === 'mark'
              ? {
                  kind,
                  records: { [code]: { runtime: 0, watchedAt: NOW } },
                }
              : { codes: [code], kind },
        );
      return press.map((op) => ({ ...scenario, op }));
    });
  });
});

export type Scenario = Readonly<{
  facts: SeriesFacts;
  listed: boolean;
  seasons: ReadonlyArray<SeasonInfo>;
  watched: Readonly<Record<string, WatchRecord>>;
  skipped: ReadonlyArray<string>;
  prefs: Omit<Prefs, 'skipped'>;
}>;

/** The store's view of the show, as its seed draws it */
export const viewOf = (scenario: Scenario): SeriesBase => ({
  over: isOver(scenario.facts),
  prefs: {
    firstTrackingAnsweredAt: null,
    neverAskBefore: false,
    paused: scenario.prefs.paused,
    snoozedUntil: scenario.prefs.snoozedUntil,
    waitSeason: scenario.prefs.waitSeason,
  },
  seasons: scenario.seasons,
  seriesId: SERIES_ID,
  skipped: [...scenario.skipped].sort() as EpisodeCode[],
  status: { isFavorited: false, isWatchlisted: scenario.listed },
  watched: scenario.watched as Record<EpisodeCode, WatchRecord>,
});
