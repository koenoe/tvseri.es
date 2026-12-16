import type { EpisodeCode } from '@tvseri.es/schemas';
import {
  CONNECTION_SERVICES,
  episodeCode,
  MAX_SEASON_NUMBER,
  MIN_WATCHED_AT,
  syncTagPrefix,
  WATCH_SOURCES,
} from '@tvseri.es/schemas';
import fc from 'fast-check';
import type { SeasonInfo, SeriesBase, SeriesSeed, WatchRecord } from '../types';

/** A fixed "now" for generated dates (30 Nov 2026, 21:00 UTC) */
export const NOW = Date.UTC(2026, 10, 30, 21);

export const watchedAt = fc.integer({ max: NOW, min: MIN_WATCHED_AT });

/** An import id as stored: an import's UUID or a sync's tag */
const importId = fc.oneof(
  fc.uuid({ version: 4 }),
  fc
    .tuple(fc.constantFrom(...CONNECTION_SERVICES), fc.uuid({ version: 4 }))
    .map(([service, id]) => `${syncTagPrefix(service)}${id}`),
);

/**
 * A watched item as the API answers a seed or a write with it: any number
 * the keys hold, and a runtime as TMDB gives it (a scope mark stores it
 * unbounded)
 */
export const storedItem: fc.Arbitrary<
  NonNullable<SeriesSeed['watched']>[number]
> = fc.record(
  {
    dateUnknown: fc.constant(true as const),
    episodeNumber: fc.integer({ max: 9999, min: 0 }),
    importId,
    runtime: fc.integer({ max: 3000, min: 0 }),
    seasonNumber: fc.integer({ max: MAX_SEASON_NUMBER, min: 0 }),
    source: fc.constantFrom(...WATCH_SOURCES),
    watchedAt,
    watchProviderName: fc.oneof(
      fc.constant(null),
      fc.constantFrom('Plex', 'Netflix', 'Disney Plus', 'BBC iPlayer'),
    ),
  },
  { requiredKeys: ['episodeNumber', 'seasonNumber', 'watchedAt'] },
);

/** A small show: up to four seasons (specials maybe), some numbered on */
export const seasons: fc.Arbitrary<ReadonlyArray<SeasonInfo>> = fc
  .uniqueArray(fc.integer({ max: 4, min: 0 }), { maxLength: 4, minLength: 1 })
  .chain((numbers) =>
    fc.tuple(
      ...numbers.map((seasonNumber) =>
        fc
          .record({
            airedEpisodeCount: fc.integer({ max: 6, min: 0 }),
            extra: fc.integer({ max: 2, min: 0 }),
            firstEpisodeNumber: fc.option(fc.integer({ max: 20, min: 1 }), {
              nil: undefined,
            }),
          })
          .map(
            ({ airedEpisodeCount, extra, firstEpisodeNumber }): SeasonInfo => ({
              airedEpisodeCount,
              episodeCount: airedEpisodeCount + extra,
              seasonNumber,
              ...(firstEpisodeNumber === undefined
                ? {}
                : { firstEpisodeNumber }),
            }),
          ),
      ),
    ),
  );

/** Codes in and around a show's seasons: aired, unaired, made-up, specials */
export const codeIn = (list: ReadonlyArray<SeasonInfo>) =>
  fc
    .record({
      episodeNumber: fc.integer({ max: 28, min: 0 }),
      seasonNumber: fc.oneof(
        fc.constantFrom(...list.map((season) => season.seasonNumber)),
        fc.integer({ max: 5, min: 0 }),
      ),
    })
    .map((ref) => episodeCode(ref) as EpisodeCode);

export const record: fc.Arbitrary<WatchRecord> = fc.record(
  {
    dateUnknown: fc.constant(true as const),
    runtime: fc.integer({ max: 90, min: 0 }),
    source: fc.constantFrom(...WATCH_SOURCES),
    watchedAt,
  },
  { requiredKeys: ['runtime', 'watchedAt'] },
);

/**
 * A show's base as the store holds it. `consistent`: no code is both
 * watched and skipped (marking-46), as every base the API seeds is
 */
export const base = (
  options: Readonly<{ consistent?: boolean }> = {},
): fc.Arbitrary<SeriesBase> =>
  seasons.chain((list) =>
    fc
      .record({
        favourite: fc.boolean(),
        over: fc.boolean(),
        skipped: fc.uniqueArray(codeIn(list), { maxLength: 6 }),
        watched: fc.dictionary(codeIn(list), record, { maxKeys: 10 }),
        watchlisted: fc.boolean(),
      })
      .map(({ favourite, over, skipped, watched, watchlisted }): SeriesBase => {
        const kept = options.consistent
          ? skipped.filter((code) => !watched[code])
          : skipped;
        return {
          over,
          prefs: null,
          seasons: list,
          seriesId: 7,
          skipped: [...kept].sort(),
          status: { isFavorited: favourite, isWatchlisted: watchlisted },
          watched: watched as Record<EpisodeCode, WatchRecord>,
        };
      }),
  );

/** Every aired episode of a season list, specials too, in order */
const airedCodes = (list: ReadonlyArray<SeasonInfo>) =>
  list.flatMap((season) =>
    Array.from({ length: season.airedEpisodeCount }, (_, index) =>
      episodeCode({
        episodeNumber: (season.firstEpisodeNumber ?? 1) + index,
        seasonNumber: season.seasonNumber,
      }),
    ),
  ) as EpisodeCode[];

/**
 * A base whose aired episodes are each watched, skipped or open, so done,
 * finished-through-skips and complete shows come up often, plus a few
 * records off the aired episodes (unaired, made-up, below a numbered-on
 * season's first). No code is both watched and skipped.
 */
export const progressBase: fc.Arbitrary<SeriesBase> = seasons.chain((list) => {
  const aired = airedCodes(list);
  return fc
    .record({
      extra: fc.dictionary(codeIn(list), record, { maxKeys: 2 }),
      favourite: fc.boolean(),
      marks: fc.tuple(
        ...aired.map(() =>
          fc.oneof(
            { arbitrary: fc.constant('watched' as const), weight: 3 },
            { arbitrary: fc.constant('skipped' as const), weight: 1 },
            { arbitrary: fc.constant('open' as const), weight: 1 },
          ),
        ),
      ),
      records: fc.array(record, {
        maxLength: aired.length,
        minLength: aired.length,
      }),
      watchlisted: fc.boolean(),
    })
    .map(({ extra, favourite, marks, records, watchlisted }): SeriesBase => {
      const watched: Record<EpisodeCode, WatchRecord> = {};
      const skipped: EpisodeCode[] = [];
      aired.forEach((code, index) => {
        if (marks[index] === 'watched') {
          watched[code] = records[index]!;
        } else if (marks[index] === 'skipped') {
          skipped.push(code);
        }
      });
      const open = new Set(aired.filter((_, index) => marks[index] === 'open'));
      for (const [code, each] of Object.entries(extra)) {
        if (
          !skipped.includes(code as EpisodeCode) &&
          !open.has(code as EpisodeCode)
        ) {
          watched[code as EpisodeCode] = each;
        }
      }
      return {
        over: false,
        prefs: null,
        seasons: list,
        seriesId: 7,
        skipped: skipped.sort(),
        status: { isFavorited: favourite, isWatchlisted: watchlisted },
        watched,
      };
    });
});
