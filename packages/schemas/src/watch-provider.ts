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

/** A streaming service as the mark, batch and import bodies send it */
export const WatchProviderBodySchema = v.object({
  ...WatchProviderSchema.entries,
  logoPath: LogoPathSchema,
  name: ProviderNameSchema,
});

/** Most streaming services one user keeps */
export const MAX_WATCH_PROVIDERS = 60;

/**
 * One streaming service as a client sends it. The API builds `logo` from
 * `logoPath` itself, so a `logo` sent along is ignored; stored services are
 * read through this too (one that fails it is left out).
 */
export const WatchProviderInputSchema = v.object({
  color: v.optional(HexColorSchema),
  id: PositiveIdSchema,
  logoPath: LogoPathSchema,
  name: ProviderNameSchema,
});

export type WatchProviderInput = v.InferOutput<typeof WatchProviderInputSchema>;
