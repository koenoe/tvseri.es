import * as v from 'valibot';

import { AppFactSchema, AppPersonSchema, AppSeasonToneSchema } from './parts';

/**
 * A season in the season menu, the same for everyone: the state says
 * nothing about a viewer (the airing day or the announced year; their own
 * "4 of 10" is `/series/:id/me`'s)
 */
const AppSeasonOptionSchema = v.strictObject({
  /** Spoken: "Season 3, 10 episodes", "Season 6, coming 2027" */
  label: v.string(),
  /** "Season 3", "Specials" */
  name: v.string(),
  number: v.number(),
  /** "E05 Fri", "2027"; '' for none */
  state: v.string(),
  /** "2024 · 10 episodes", "Announced", "No date yet" */
  sub: v.string(),
  tone: AppSeasonToneSchema,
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
  information: v.array(
    v.strictObject({ label: v.string(), value: v.string() }),
  ),
  keywords: v.array(v.string()),
  /** The Information block, in the web's order */
  /** `facts` with each one's kind, for its icon (`HeroMeta`) */
  meta: v.array(AppFactSchema),
  /**
   * The Information block's network logo; null without a network. Its name
   * stands in when `logo` is ''. The web draws it in a 96 × 32 box, left
   * aligned, its own shape unknown until it loads
   */
  network: v.nullable(
    v.strictObject({
      id: v.number(),
      /** TMDB's wide logo URL, '' without one */
      logo: v.string(),
      name: v.string(),
      /**
       * true: drawn white (a silhouette); false: the logo can't be whitened
       * (a filled block), so it keeps its own colours on a light chip
       */
      silhouette: v.boolean(),
    }),
  ),
  recommendations: v.array(
    v.strictObject({ id: v.number(), poster: v.string(), title: v.string() }),
  ),
  /** Specials last */
  seasons: v.array(AppSeasonOptionSchema),
  slug: v.string(),
  title: v.string(),
});

export type AppSeries = v.InferOutput<typeof AppSeriesSchema>;
