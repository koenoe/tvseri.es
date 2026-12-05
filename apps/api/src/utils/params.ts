import {
  CountryCodeSchema,
  idListSchema,
  MAX_SEASON_NUMBER,
} from '@tvseri.es/schemas';
import * as v from 'valibot';

export const NumericIdSchema = v.pipe(
  v.string(),
  v.regex(/^[1-9]\d{0,9}$/, 'Expected a numeric id'),
  v.transform(Number),
);

/** A user id (a ULID; bounded so it can't be anything as a key) */
export const UserIdSchema = v.pipe(v.string(), v.regex(/^[\w-]{1,64}$/));

/**
 * The longest stored username: names chosen before the 30-character cap
 * went up to 128 and stay readable
 */
const STORED_USERNAME_MAX = 128;

/** A stored username to look up (any shape: lookups slugify), bounded */
export const UsernameParamSchema = v.pipe(
  v.string(),
  v.minLength(1),
  v.maxLength(STORED_USERNAME_MAX),
);

/**
 * `/user/:id`: a user id (any case, stored upper case) or `@username` (the
 * web's Library), as the lookup it asks for
 */
export const UserRefSchema = v.union([
  v.pipe(
    UserIdSchema,
    v.transform((userId) => ({ userId: userId.toUpperCase() })),
  ),
  v.pipe(
    v.string(),
    v.startsWith('@'),
    v.transform((ref) => ref.slice(1)),
    UsernameParamSchema,
    v.transform((username) => ({ username })),
  ),
]);

export const YearParamSchema = v.pipe(
  v.string(),
  v.regex(/^\d{4}$/),
  v.transform(Number),
  v.minValue(2000),
  v.maxValue(2100),
);

export const IdParamSchema = v.object({ id: NumericIdSchema });

/** A season or episode number in a path segment (0 for specials), as a number */
const numberParam = (max: number) =>
  v.pipe(
    v.string(),
    v.regex(/^\d{1,4}$/, 'Expected a number'),
    v.transform(Number),
    v.maxValue(max),
  );

export const SeasonParamSchema = v.object({
  ...IdParamSchema.entries,
  season: numberParam(MAX_SEASON_NUMBER),
});

export const EpisodeParamSchema = v.object({
  ...SeasonParamSchema.entries,
  episode: numberParam(9999),
});

export const ItemIdParamSchema = v.object({ 'item-id': NumericIdSchema });

/** The mark routes' `/series/:series-id`, as numbers (EpisodeForWatchedSchema's bounds) */
export const MarkSeriesParamSchema = v.object({ 'series-id': NumericIdSchema });

export const MarkSeasonParamSchema = v.object({
  ...MarkSeriesParamSchema.entries,
  season: numberParam(MAX_SEASON_NUMBER),
});
const MAX_IDS = 50;

/** Clients should send them sorted, so equal lists share one CDN key. */
export const IdListQuerySchema = v.object({ ids: idListSchema(MAX_IDS) });

const SearchTextSchema = v.pipe(
  v.string(),
  v.trim(),
  v.minLength(1),
  v.maxLength(100),
);

export const SearchQuerySchema = v.object({ q: SearchTextSchema });

export const SeriesSearchQuerySchema = v.object({
  q: SearchTextSchema,
  year: v.optional(v.pipe(v.string(), v.regex(/^\d{4}$/))),
});

/** An empty value counts as absent. */
export const RegionQuerySchema = v.object({
  region: v.optional(
    v.pipe(v.string(), v.trim(), v.toUpperCase(), v.regex(/^(?:[A-Z]{2})?$/)),
  ),
});

/**
 * `?region=` on the overview and calendar: the web's region for the viewer
 * (the saved country, else where they are), for the tickets' services when
 * the viewer saved no country; the API only sees the web server's location
 */
export const ViewerRegionQuerySchema = v.object({
  region: v.optional(CountryCodeSchema),
});

export const WatchProvidersQuerySchema = v.object({
  ...RegionQuerySchema.entries,
  include_colors: v.optional(v.picklist(['true', 'false'])),
});
