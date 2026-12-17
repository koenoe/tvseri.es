import * as v from 'valibot';

import { UnresolvedKeySchema } from './connections';

/**
 * A review list's fix or Skip, as the web's card and the native app send it
 * (the web's actions, the app's routes). One covers a summed-up group: a
 * few API calls' worth.
 */
const REVIEW_KEYS_PER_ACTION = 500;

const ReviewCellSchema = v.union([
  v.pipe(v.string(), v.maxLength(1000)),
  v.number(),
]);
const ReviewIdSchema = v.pipe(v.number(), v.integer(), v.minValue(1));
const NumberInSeasonSchema = v.pipe(v.number(), v.integer(), v.minValue(0));

/**
 * An entry as the list sent it back. Re-sent rather than read again: the API
 * lists the review entries only by page, and it closes only keys that are
 * the viewer's own, so a doctored row can at most mark an episode the
 * viewer could mark by hand.
 */
export const ReviewEntrySchema = v.object({
  key: UnresolvedKeySchema,
  row: v.object({
    episode: ReviewCellSchema,
    season: ReviewCellSchema,
    title: v.pipe(v.string(), v.maxLength(1000)),
  }),
  watchedAt: v.pipe(v.number(), v.integer(), v.minValue(0)),
});
export type ReviewEntry = v.InferOutput<typeof ReviewEntrySchema>;

export const ReviewPickSchema = v.variant('kind', [
  v.object({ kind: v.literal('series'), seriesId: ReviewIdSchema }),
  v.object({
    episodeNumber: NumberInSeasonSchema,
    kind: v.literal('episode'),
    seasonNumber: NumberInSeasonSchema,
    seriesId: ReviewIdSchema,
  }),
]);
export type ReviewPick = v.InferOutput<typeof ReviewPickSchema>;

export const ReviewResolveInputSchema = v.object({
  entries: v.pipe(
    v.array(ReviewEntrySchema),
    v.minLength(1),
    v.maxLength(REVIEW_KEYS_PER_ACTION),
  ),
  pick: ReviewPickSchema,
});

export const ReviewDismissInputSchema = v.object({
  keys: v.pipe(
    v.array(UnresolvedKeySchema),
    v.minLength(1),
    v.maxLength(REVIEW_KEYS_PER_ACTION),
  ),
});

/** The next page's cursor (the API's last key); null reads the first page again */
export const ReviewCursorSchema = v.nullable(UnresolvedKeySchema);
