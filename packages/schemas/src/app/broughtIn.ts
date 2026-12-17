import * as v from 'valibot';

import { CONNECTION_SERVICES } from '../connection-service';
import { ColourSchema } from './lineParts';

/** A service that brings watches in by itself: a sync's service, or Plex */
const AppBroughtInServiceSchema = v.picklist([...CONNECTION_SERVICES, 'plex']);

/**
 * One episode a service brought in: its series' poster, its code
 * ("S02E04") and when it was watched, by which service
 */
const AppBroughtInItemSchema = v.strictObject({
  /** When it was watched: the day header and the row's time come from it */
  at: v.number(),
  code: v.string(),
  episode: v.pipe(v.number(), v.integer(), v.minValue(0)),
  poster: v.nullable(v.string()),
  season: v.pipe(v.number(), v.integer(), v.minValue(0)),
  seriesId: v.number(),
  service: AppBroughtInServiceSchema,
  title: v.string(),
});

/**
 * `GET /api/app/me/brought-in?cursor=`: Brought in (`passes-spec` §1.4),
 * one timeline across every service and Plex, newest first; the app groups
 * it by day by the relative-date rules. `services` names each service the
 * page's rows came from, with the bar's colour.
 */
export const AppBroughtInSchema = v.strictObject({
  /** "What your services bring in shows here, newest first." */
  empty: v.string(),
  items: v.array(AppBroughtInItemSchema),
  /** The next page's `cursor`; null on the last */
  nextCursor: v.nullable(v.string()),
  services: v.array(
    v.strictObject({
      /** The row's bar */
      brand: ColourSchema,
      id: AppBroughtInServiceSchema,
      /** Trailing each of its rows */
      name: v.string(),
    }),
  ),
  /** "Brought in" */
  title: v.string(),
});

export type AppBroughtIn = v.InferOutput<typeof AppBroughtInSchema>;
