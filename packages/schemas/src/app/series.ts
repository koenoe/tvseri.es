import * as v from 'valibot';

import { AppPersonSchema } from './parts';

/** A season in the season menu, the same for everyone */
const AppSeasonOptionSchema = v.strictObject({
  /** "Season 3", "Specials" */
  name: v.string(),
  number: v.number(),
  /** "2024 · 10 episodes", "Announced", "No date yet" */
  sub: v.string(),
});

/**
 * `GET /api/app/series/:id`: the series page as it is for everyone (the
 * viewer's parts are `/series/:id/me`), built from the web page's cached
 * reads. A part whose read failed is empty (null or []) rather than failing
 * the page; the series itself failing is a 502.
 */
export const AppSeriesSchema = v.strictObject({
  art: v.strictObject({
    /** TMDB URLs, '' for what the series lacks */
    backdrop: v.string(),
    /** `#rrggbb`: the page ink */
    backdropColor: v.string(),
    logo: v.string(),
    poster: v.string(),
  }),
  /** The faces before "+N"; null without a cast (or when it didn't load) */
  cast: v.nullable(
    v.strictObject({
      faces: v.array(AppPersonSchema),
      /** Spoken: "All cast and crew, 57 people" */
      label: v.string(),
      /** "+52", null when the faces are everyone */
      more: v.nullable(v.string()),
    }),
  ),
  creators: v.array(v.strictObject({ id: v.number(), name: v.string() })),
  description: v.string(),
  /** The hero's meta line: "2022", "5 seasons", "Comedy, Drama" */
  facts: v.array(v.string()),
  id: v.number(),
  /** IMDb: the rating, or the same link greyed out; null without an IMDb id or a rating */
  imdb: v.nullable(
    v.strictObject({
      rating: v.nullable(
        v.strictObject({
          /** "8.6" */
          value: v.string(),
          /** "350K", '' without votes */
          votes: v.string(),
        }),
      ),
      url: v.nullable(v.string()),
    }),
  ),
  /** The Information block, in the web's order */
  information: v.array(
    v.strictObject({ label: v.string(), value: v.string() }),
  ),
  keywords: v.array(v.string()),
  recommendations: v.array(
    v.strictObject({ id: v.number(), poster: v.string(), title: v.string() }),
  ),
  /** Specials last */
  seasons: v.array(AppSeasonOptionSchema),
  slug: v.string(),
  title: v.string(),
});

export type AppSeries = v.InferOutput<typeof AppSeriesSchema>;
