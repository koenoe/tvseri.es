import * as v from 'valibot';
import { TvSeriesSchema } from './tv-series';
import { TvSeriesForWatchedSchema, WatchedAtSchema } from './watched';

export const ListItemSchema = v.object({
  createdAt: v.optional(v.number()),
  id: TvSeriesSchema.entries.id,
  position: v.optional(v.number()),
  posterImage: TvSeriesSchema.entries.posterImage,
  posterPath: TvSeriesSchema.entries.posterPath,
  slug: TvSeriesSchema.entries.slug,
  status: TvSeriesSchema.entries.status,
  title: TvSeriesSchema.entries.title,
});

export type ListItem = v.InferOutput<typeof ListItemSchema>;

/**
 * What a client adds to Favourites or the watchlist: a positive integer id
 * and, when given, a time in the watched window. The show's title, slug,
 * poster and status are the API's own, from TMDB by id: the ones older
 * clients still send are accepted and ignored (a list is read on public
 * profiles, so a client never names what it shows).
 */
export const CreateListItemSchema = v.object({
  createdAt: v.optional(WatchedAtSchema),
  id: TvSeriesForWatchedSchema.entries.id,
  position: v.optional(v.pipe(v.number(), v.integer(), v.minValue(0))),
});

export type CreateListItem = v.InferOutput<typeof CreateListItemSchema>;
