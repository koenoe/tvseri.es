import * as v from 'valibot';

import { readonlyArray, readonlyObject, readonlyRecord } from './readonly';
import { TvSeriesSchema } from './tv-series';

/** A genre next to the landing's subject, with its share of the shows */
const LandingGenreShareSchema = readonlyObject({
  /** Shows with both the landing's tag and this genre */
  count: v.number(),
  id: v.number(),
  name: v.string(),
  /** `count` as a whole percentage of the landing's shows */
  percent: v.number(),
  slug: v.string(),
});

export type LandingGenreShare = v.InferOutput<typeof LandingGenreShareSchema>;

/** A theme (TMDB keyword) with its own landing, `/theme/{slug}` */
const LandingThemeChipSchema = readonlyObject({
  /** Shows with the landing's tag and this theme (see each facts type) */
  count: v.number(),
  id: v.number(),
  name: v.string(),
  slug: v.string(),
});

export type LandingThemeChip = v.InferOutput<typeof LandingThemeChipSchema>;

/** One option of a landing row's switch, with the discover filter it applies */
const LandingSwitchOptionSchema = readonlyObject({
  count: v.number(),
  filter: readonlyRecord(v.string(), v.string()),
  key: v.string(),
  label: v.string(),
});

export type LandingSwitchOption = v.InferOutput<
  typeof LandingSwitchOptionSchema
>;

/** What every landing's facts carry, `type` naming the landing */
const landingFactsBase = <const TType extends string>(type: TType) => ({
  /** Every show of the landing on TMDB (with at least one air date) */
  count: v.number(),
  slug: v.string(),
  type: v.literal(type),
});

const GenreLandingFactsSchema = readonlyObject({
  ...landingFactsBase('genre'),
  /** The other genres most often shared with this one, biggest first (up to 3) */
  alsoWith: readonlyArray(LandingGenreShareSchema),
  /** "By kind" tabs: the first four chips with at least 12 shows */
  byKind: readonlyArray(LandingThemeChipSchema),
  /** Shows that first aired in the last 12 months */
  newLastYear: v.number(),
  /** The decade in which most of the genre's shows started; null without shows */
  peakDecade: v.nullable(
    readonlyObject({ count: v.number(), slug: v.string() }),
  ),
  /** Sub-genre chips: themes shared with the genre, `count` = shows with both (up to 6) */
  subGenres: readonlyArray(LandingThemeChipSchema),
});

export type GenreLandingFacts = v.InferOutput<typeof GenreLandingFactsSchema>;

const ThemeLandingFactsSchema = readonlyObject({
  ...landingFactsBase('theme'),
  /** "Next door" tabs: `count` = shows with that theme but not this one, at least 12 (up to 4) */
  nextDoor: readonlyArray(LandingThemeChipSchema),
  /** "Often tagged with": themes shared with this one, `count` = shows with both (up to 6) */
  oftenTaggedWith: readonlyArray(LandingThemeChipSchema),
  /** The genres most often shared with the theme (up to 2) */
  topGenres: readonlyArray(LandingGenreShareSchema),
});

export type ThemeLandingFacts = v.InferOutput<typeof ThemeLandingFactsSchema>;

const NetworkLandingFactsSchema = readonlyObject({
  ...landingFactsBase('network'),
  /** The switch of "The best of": decades when 2+ of them hold 6+ shows, else genres */
  bestBy: readonlyObject({
    kind: v.picklist(['decades', 'genres']),
    options: readonlyArray(LandingSwitchOptionSchema),
  }),
  /**
   * Shows whose first listed network is this one, found among the network's
   * most popular `scanned` shows. `found` is the exact number of originals
   * when `exact` (every show was scanned); `items` holds the first 20 with a poster.
   */
  originals: readonlyObject({
    exact: v.boolean(),
    found: v.number(),
    items: readonlyArray(TvSeriesSchema),
    scanned: v.number(),
  }),
});

export type NetworkLandingFacts = v.InferOutput<
  typeof NetworkLandingFactsSchema
>;

const CountryLandingFactsSchema = readonlyObject({
  ...landingFactsBase('country'),
  /**
   * "Made for": the networks with most shows made in the country (at least 12
   * each, up to 6). Empty when fewer than 3 qualify, so the switch is hidden.
   */
  madeFor: readonlyArray(
    readonlyObject({
      count: v.number(),
      id: v.number(),
      name: v.string(),
      slug: v.string(),
    }),
  ),
});

export type CountryLandingFacts = v.InferOutput<
  typeof CountryLandingFactsSchema
>;

const DecadeLandingFactsSchema = readonlyObject(landingFactsBase('decade'));

export type DecadeLandingFacts = v.InferOutput<typeof DecadeLandingFactsSchema>;

const LanguageLandingFactsSchema = readonlyObject(landingFactsBase('language'));

export type LanguageLandingFacts = v.InferOutput<
  typeof LanguageLandingFactsSchema
>;

/** `GET /discover/landing/:type/:slug/facts`: one landing's facts, by `type` */
export const LandingFactsSchema = v.union([
  GenreLandingFactsSchema,
  ThemeLandingFactsSchema,
  NetworkLandingFactsSchema,
  CountryLandingFactsSchema,
  DecadeLandingFactsSchema,
  LanguageLandingFactsSchema,
]);

export type LandingFacts = v.InferOutput<typeof LandingFactsSchema>;

/**
 * `GET /discover/landing/:type/counts?slugs=a,b,c`: every show of each landing
 * on TMDB (the same number as its facts' `count`, without computing the
 * facts). Unknown slugs are left out.
 */
export const LandingCountsSchema = readonlyObject({
  counts: readonlyRecord(v.string(), v.number()),
});

export type LandingCounts = v.InferOutput<typeof LandingCountsSchema>;
