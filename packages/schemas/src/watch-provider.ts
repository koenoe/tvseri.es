import * as v from 'valibot';

import { HexColorSchema } from './hex-color';
import { PositiveIdSchema } from './positive-id';

/** A TMDB image path, e.g. `/abc123.jpg` */
export const TMDB_IMAGE_PATH_REGEX =
  /^\/[A-Za-z0-9_-]+\.(?:jpe?g|png|svg|webp)$/;

// TMDB lists a few services without a logo
const LogoPathSchema = v.union([
  v.literal(''),
  v.pipe(v.string(), v.regex(TMDB_IMAGE_PATH_REGEX)),
]);

const ProviderNameSchema = v.pipe(v.string(), v.minLength(1), v.maxLength(100));

/**
 * A streaming service as stored and served. Unbounded: one stored before the
 * bounds must still parse, or `GET /me` fails and its owner acts signed out.
 * `id` stays any number: Plex is 0.
 */
export const WatchProviderSchema = v.object({
  color: v.optional(v.string()),
  id: v.number(),
  logo: v.string(),
  logoPath: v.string(),
  name: v.string(),
});

export type WatchProvider = v.InferOutput<typeof WatchProviderSchema>;

/**
 * A streaming service as the mark, batch and import bodies name it: its id
 * (Plex is 0). The API stores TMDB's name and logo for it (History is read
 * on public profiles); what older clients still send along is accepted,
 * bounded as before, and ignored.
 */
export const WatchProviderBodySchema = v.object({
  color: v.optional(v.string()),
  id: v.pipe(v.number(), v.integer(), v.minValue(0)),
  logo: v.optional(v.pipe(v.string(), v.maxLength(500))),
  logoPath: v.optional(LogoPathSchema),
  name: v.optional(ProviderNameSchema),
});

/** Most streaming services one user keeps */
export const MAX_WATCH_PROVIDERS = 60;

/**
 * One stored streaming service as read back (one that fails it is left out:
 * older writes weren't validated). The API builds `logo` from `logoPath`.
 */
export const WatchProviderInputSchema = v.object({
  color: v.optional(HexColorSchema),
  id: PositiveIdSchema,
  logoPath: LogoPathSchema,
  name: ProviderNameSchema,
});

export type WatchProviderInput = v.InferOutput<typeof WatchProviderInputSchema>;

/**
 * One of a member's services as a client saves it: its id. The API stores
 * TMDB's name and logo and works out the colour (a member's services are
 * read on public profiles); what older clients still send along is
 * accepted, bounded as before, and ignored.
 */
export const WatchProviderRefSchema = v.object({
  color: v.optional(HexColorSchema),
  id: PositiveIdSchema,
  logoPath: v.optional(LogoPathSchema),
  name: v.optional(ProviderNameSchema),
});
