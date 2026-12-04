import {
  EpisodeCodeSchema,
  type LibraryIds,
  PausedChoiceSchema,
  type StoppedAt,
  type WaitSeason,
  WatchSourceSchema,
} from '@tvseri.es/schemas';
import * as v from 'valibot';

import type { SeriesSeed } from './types';

/**
 * The browser's checks of the site's own marking routes. Typed against the
 * shapes the rest of the code uses, every key listed (`satisfies`): a field
 * the type gains fails to compile here rather than vanishing from the answer.
 * The parts `@tvseri.es/schemas` has a schema for (episode codes, watch
 * sources) come from there; it has only types for these answers, and
 * `SeriesSeed` is the web's own shape. Tolerant where the API may be newer
 * than this page: an unknown `source`, a skipped code that is no episode.
 */

type Entries<T> = Readonly<Record<keyof T, v.GenericSchema>>;

const IdsSchema = v.array(v.number());

/** `GET /api/me/library-ids` */
export const LibraryIdsSchema: v.GenericSchema<unknown, LibraryIds> = v.object({
  favorites: IdsSchema,
  inProgress: IdsSchema,
  started: v.optional(IdsSchema),
  stopped: v.optional(IdsSchema),
  upToDate: v.optional(IdsSchema),
  watched: IdsSchema,
  watchlist: IdsSchema,
} satisfies Entries<LibraryIds>);

type SeedRecord = NonNullable<SeriesSeed['watched']>[number];
type SeedStatus = NonNullable<SeriesSeed['status']>;

const SeasonSchema = v.object({
  airedEpisodeCount: v.number(),
  episodeCount: v.number(),
  firstEpisodeNumber: v.optional(v.number()),
  placeholder: v.optional(v.literal(true)),
  seasonNumber: v.number(),
  started: v.optional(v.literal(true)),
} satisfies Entries<SeriesSeed['seasons'][number]>);

const RecordSchema = v.object({
  dateUnknown: v.optional(v.literal(true)),
  episodeNumber: v.number(),
  importId: v.optional(v.string()),
  runtime: v.optional(v.number()),
  seasonNumber: v.number(),
  // A source this page doesn't know yet (the API ships first) is left out,
  // as `watchSourceOf` would: the record itself still counts
  source: v.fallback(v.optional(WatchSourceSchema), undefined),
  watchedAt: v.number(),
  watchProviderName: v.optional(v.nullable(v.string())),
} satisfies Entries<SeedRecord>);

const WaitSeasonSchema = v.object({
  at: v.number(),
  season: v.number(),
  until: v.nullable(v.string()),
} satisfies Entries<WaitSeason>);

const StoppedAtSchema = v.object({
  at: v.number(),
  code: EpisodeCodeSchema,
} satisfies Entries<StoppedAt>);

const StatusSchema = v.object({
  isFavorited: v.boolean(),
  isWatchlisted: v.boolean(),
  prefs: v.object({
    firstTrackingAnsweredAt: v.nullable(v.number()),
    neverAskBefore: v.boolean(),
    // a value this build doesn't know (a newer API) reads as no answer
    paused: v.optional(v.fallback(v.nullable(PausedChoiceSchema), null)),
    // A code that is no episode marks nothing: dropped, not the whole show
    skipped: v.pipe(
      v.array(v.unknown()),
      v.filterItems((code) => v.is(EpisodeCodeSchema, code)),
      v.array(EpisodeCodeSchema),
    ),
    snoozedUntil: v.optional(v.nullable(v.number())),
    stoppedAt: v.optional(v.nullable(StoppedAtSchema)),
    waitSeason: v.optional(v.nullable(WaitSeasonSchema)),
  } satisfies Entries<SeedStatus['prefs']>),
} satisfies Entries<SeedStatus>);

/** `GET /api/me/series/:id` */
export const SeriesSeedSchema: v.GenericSchema<unknown, SeriesSeed> = v.object({
  fetchedAt: v.optional(v.number()),
  // absent from an older deploy's seed (skew): read as still coming, so a
  // running series never reads Finished
  over: v.optional(v.boolean(), false),
  seasons: v.array(SeasonSchema),
  seriesId: v.number(),
  status: v.optional(v.nullable(StatusSchema)),
  unavailable: v.optional(v.literal(true)),
  watched: v.optional(v.array(RecordSchema)),
} satisfies Entries<SeriesSeed>);
