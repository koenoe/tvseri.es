import * as v from 'valibot';

import { ReturnEstimateSchema } from '../return-estimate';
import { AppLandingLinkSchema } from './discover';
import {
  AppFactSchema,
  AppPersonSchema,
  AppProviderSchema,
  AppSeasonToneSchema,
} from './parts';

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
 * the page, and `degraded`; the cast and the recommendations also say so
 * (`castFailed`, `recommendationsFailed`), for the web's failed cards. The
 * series itself failing is a 502.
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
  /** The faces before "+N"; null without a cast, or when it didn't load (`castFailed`) */
  cast: v.nullable(
    v.strictObject({
      faces: v.array(AppPersonSchema),
      /** Spoken: "All cast and crew, 57 people" */
      label: v.string(),
      /** "+52", null when the faces are everyone */
      more: v.nullable(v.string()),
    }),
  ),
  /**
   * The age rating beside the meta line in the region the app names
   * (`?region=`, else US); null where the series has none there (or it
   * didn't load)
   */
  /** The cast didn't load: "The cast didn't load." in its place (`Cast`) */
  castFailed: v.boolean(),
  contentRating: v.nullable(
    v.strictObject({
      /** Spoken: "Rated 15" */
      label: v.string(),
      /** "15", "TV-MA": drawn in its outlined box */
      value: v.string(),
    }),
  ),
  creators: v.array(v.strictObject({ id: v.number(), name: v.string() })),
  /**
   * A part of this answer didn't load (its empty value stands in): an app
   * holding a whole answer for this series keeps that one rather than
   * replace it with this, and asks again later
   */
  degraded: v.boolean(),
  description: v.string(),
  /** The hero's meta line: "2022", "5 seasons", "Comedy, Drama" */
  facts: v.array(v.string()),
  /**
   * The meta line's genres one by one (`HeroMeta`), each opening its genre
   * landing; a genre without one is plain words
   */
  genres: v.array(AppLandingLinkSchema),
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
  /**
   * The Information block, in the web's order. `parts` are `value`'s words
   * as the page links them, joined by ", ": the country, each spoken
   * language and the network open their landings; any other fact is one
   * plain part
   */
  information: v.array(
    v.strictObject({
      label: v.string(),
      parts: v.array(AppLandingLinkSchema),
      value: v.string(),
    }),
  ),
  /**
   * Storyline's keyword chips (`Keywords`): a keyword of a theme's set
   * opens the theme, a genre TMDB only has as a keyword its genre; the
   * rest are plain chips
   */
  keywords: v.array(AppLandingLinkSchema),
  /** `facts` with each one's kind, for its icon (`HeroMeta`) */
  meta: v.array(AppFactSchema),
  /**
   * The Information block's network logo; null without a network. Its name
   * stands in when `logo` is ''. The web draws it in a 96 × 32 box, left
   * aligned, its own shape unknown until it loads; its landing is the
   * Network item's part in `information`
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
  /**
   * The Information block's Next season confidence meter and reason line
   * (`NextSeason`): null when the series has no outlook or TMDB already
   * dates the premiere
   */
  nextSeason: v.nullable(
    v.strictObject({
      /** null when there is no estimate (empty meter) */
      confidence: v.nullable(ReturnEstimateSchema.entries.confidence),
      /** "Low confidence · seasons 16–28 months apart" */
      reason: v.string(),
    }),
  ),
  /**
   * The hero's progress line signed out (a viewer's is `/series/:id/me`'s
   * `progress`): the empty bar and the series' size in the line's place.
   * One button: a press asks to sign in
   */
  progress: v.strictObject({
    /** The aired share, 0–100 (100 unless a season airs); nothing is watched */
    aired: v.number(),
    /** A season airs: a tick at `aired`, the rest not aired */
    airing: v.boolean(),
    /**
     * "47 episodes", "26h 51m in all" (or "next Fri Nov 13" before anything
     * airs), "Season 2 all out Tue Feb 2": plain words joined by " · ",
     * no icons; [] for a series of placeholders only
     */
    facts: v.array(v.string()),
    /** The button's spoken label: "Watch history: 47 episodes · 26h 51m in all" */
    label: v.string(),
  }),
  /**
   * The "Seen The Bear before?" card under the hero, for a series that has
   * aired (null before the premiere: nobody has seen it). Signed out it
   * shows until Not now (remembered on the device) and an answer asks to
   * sign in; signed in, `/series/:id/me`'s `askFirstTracking` decides
   */
  prompt: v.nullable(
    v.strictObject({
      /** "Finished it all" */
      finished: v.string(),
      /** The card's spoken group name: "Where are you in this series?" */
      label: v.string(),
      /** "Not now" */
      notNow: v.string(),
      /** "Seen The Bear before?": the title truncates, never the question's ends */
      question: v.string(),
      /** "Just starting" */
      starting: v.string(),
      /** "I’m up to…": opens the picker */
      upTo: v.string(),
    }),
  ),
  /**
   * The service it streams on, in the same region as `contentRating`: its
   * logo tile after the age rating (28pt, rounded 4), not a link; null
   * where nothing streams it (or it didn't load)
   */
  provider: v.nullable(AppProviderSchema),
  /** [] when there are none, or when they didn't load (`recommendationsFailed`) */
  recommendations: v.array(
    v.strictObject({
      color: v.string(),
      id: v.number(),
      poster: v.string(),
      title: v.string(),
    }),
  ),
  /** They didn't load: "Recommendations didn't load." in their place */
  recommendationsFailed: v.boolean(),
  /** Specials last */
  seasons: v.array(AppSeasonOptionSchema),
  slug: v.string(),
  title: v.string(),
  /** The airing weekly season a visitor can sign in to wait out (`SeasonSection`); null otherwise */
  wait: v.nullable(
    v.strictObject({
      /** "All 10 out Fri Dec 18" or "All out: no date yet · back when the last one airs" */
      offer: v.string(),
      season: v.number(),
    }),
  ),
  /** Official site URL for Information's Links row (http(s) only); null without one */
  website: v.nullable(v.string()),
});

export type AppSeries = v.InferOutput<typeof AppSeriesSchema>;
