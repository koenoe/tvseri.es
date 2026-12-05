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
 * What a client adds to Favourites or the watchlist: a positive integer id,
 * the bounded strings of a watched item (the title as sent is capped at 1,000
 * bytes; its lowercase is the list's sort key, `gsi1sk`) and, when given, a
 * time in the watched window.
 */
export const CreateListItemSchema = v.object({
  createdAt: v.optional(WatchedAtSchema),
  id: TvSeriesForWatchedSchema.entries.id,
  position: v.optional(v.pipe(v.number(), v.integer(), v.minValue(0))),
  posterPath: TvSeriesForWatchedSchema.entries.posterPath,
  slug: TvSeriesForWatchedSchema.entries.slug,
  status: TvSeriesSchema.entries.status,
  title: v.pipe(TvSeriesForWatchedSchema.entries.title, v.maxBytes(1000)),
});

export type CreateListItem = v.InferOutput<typeof CreateListItemSchema>;
