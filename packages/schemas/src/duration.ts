import * as v from 'valibot';

import { readonlyArray, readonlyObject } from './readonly';

export const DURATION_BUCKETS = [
  'under-6-hours',
  'one-weekend',
  'one-season',
  'long-haul',
  'complete-stories',
] as const;

export type DurationBucket = (typeof DURATION_BUCKETS)[number];

/**
 * The lengths whose count TMDB gives exactly (its miniseries and ended-show
 * totals); the others are estimates from a sample, never printed as a number
 */
export const EXACT_COUNT_BUCKETS: ReadonlySet<DurationBucket> = new Set([
  'under-6-hours',
  'complete-stories',
]);

const DurationBucketSchema = v.picklist(DURATION_BUCKETS);

/** A show as the Duration lens draws it: title, episodes, year, length */
const DurationShowSchema = readonlyObject({
  backdropImage: v.string(),
  id: v.number(),
  /** The network listed first on TMDB (Country's Where to start meta line); null when none */
  network: v.nullable(readonlyObject({ id: v.number(), name: v.string() })),
  numberOfEpisodes: v.number(),
  numberOfSeasons: v.number(),
  posterImage: v.string(),
  slug: v.string(),
  title: v.string(),
  /** Typical episode length times episodes; null when TMDB has no runtime */
  totalMinutes: v.nullable(v.number()),
  /** First air year, null when unknown */
  year: v.nullable(v.number()),
});

export type DurationShow = v.InferOutput<typeof DurationShowSchema>;

const DurationTileSchema = readonlyObject({
  bucket: DurationBucketSchema,
  /** The number on the tile */
  count: v.number(),
  /** false: an estimate scaled up from a sample of popular shows */
  exact: v.boolean(),
  /**
   * How many shows the tile's list holds (up to 20): under `MIN_POSTERS`
   * the hub leaves the tile out
   */
  listed: v.number(),
  /** Shows to dress the tile with (three posters) */
  preview: readonlyArray(DurationShowSchema),
});

/** `GET /duration`: the five tiles */
export const DurationTilesSchema = readonlyObject({
  tiles: readonlyArray(DurationTileSchema),
});

export type DurationTiles = v.InferOutput<typeof DurationTilesSchema>;

/**
 * `GET /duration/:bucket?page=`: the tile's list for the day (up to 20
 * shows, read from as many discover pages as it takes, at most 8), all on
 * page 1; `nextPage` is null.
 */
export const DurationPageSchema = readonlyObject({
  bucket: DurationBucketSchema,
  items: readonlyArray(DurationShowSchema),
  /** The next page to ask for, null at the end */
  nextPage: v.nullable(v.number()),
  page: v.number(),
});

export type DurationPage = v.InferOutput<typeof DurationPageSchema>;

const WhereToStartPickSchema = readonlyObject({
  /** `favourite` (the most-voted show) replaces `night` on a country's picks */
  kind: v.picklist(['favourite', 'long-haul', 'night', 'weekend']),
  show: DurationShowSchema,
  /** A line about the pick, built from its numbers, e.g. "4 episodes, 4h 10m in all" */
  why: v.string(),
});

export type WhereToStartPick = v.InferOutput<typeof WhereToStartPickSchema>;

/**
 * `GET /duration/where-to-start?genre=<slug>` (or `theme=<slug>`,
 * `country=<ISO2>`): up to three picks, in this order. Exactly one of the
 * three is set, naming what the picks are for.
 */
export const WhereToStartSchema = readonlyObject({
  /**
   * The next best shows per slot that has a pick (up to five each, slot
   * order, never a pick): a page whose rows above already show a pick fills
   * that slot from these. Absent in answers cached before it existed.
   */
  backups: v.optional(readonlyArray(WhereToStartPickSchema)),
  country: v.optional(v.string()),
  genre: v.optional(v.string()),
  picks: readonlyArray(WhereToStartPickSchema),
  theme: v.optional(v.string()),
});

export type WhereToStart = v.InferOutput<typeof WhereToStartSchema>;
