import * as v from 'valibot';

import type { TvSeries } from './tv-series';

/** YYYY-MM */
export const MonthSchema = v.pipe(
  v.string(),
  v.regex(/^\d{4}-(0[1-9]|1[0-2])$/),
);

const CountSchema = v.pipe(v.number(), v.integer());

/** The shortest and longest of a show's gaps between premieres, in months */
const MonthRangeSchema = v.object({ max: CountSchema, min: CountSchema });

export type MonthRange = v.InferOutput<typeof MonthRangeSchema>;

/**
 * What the reason line says: the month a show comes back in every year
 * (the months its yearly premieres fell in, since the year that run began),
 * the gaps between its latest premieres, or, with one premiere, its
 * network's usual first-to-second gap
 */
const ReturnBasisSchema = v.variant('kind', [
  v.object({
    kind: v.literal('month'),
    months: v.array(v.pipe(CountSchema, v.minValue(1), v.maxValue(12))),
    since: CountSchema,
  }),
  v.object({
    ...MonthRangeSchema.entries,
    count: CountSchema,
    kind: v.literal('gaps'),
  }),
  v.object({
    kind: v.literal('network'),
    months: CountSchema,
    network: v.string(),
  }),
]);

/**
 * When a renewed show without a date is probably back (`returnOutlook` in
 * `@tvseri.es/utils`). Worked out per request from the show's premieres and
 * cached with the response, so a rule change ships with the code.
 */
export const ReturnEstimateSchema = v.object({
  basis: ReturnBasisSchema,
  /** YYYY-MM the order sorts on: the show's own rhythm, past when it is due */
  centre: MonthSchema,
  confidence: v.picklist(['high', 'medium', 'low']),
  /** The whole window passed with no date: no new guess, "later than usual" */
  late: v.boolean(),
  /** TMDB lists the coming season with this many episodes, which raised the confidence a step */
  listed: v.optional(CountSchema),
  /** YYYY-MM, what the words come from: not before next month while a later month is left */
  window: v.object({ from: MonthSchema, to: MonthSchema }),
});

export type ReturnEstimate = v.InferOutput<typeof ReturnEstimateSchema>;
export type ReturnConfidence = ReturnEstimate['confidence'];

/** An estimate, or none and why: `irregular` when its gaps rule one out */
const ReturnOutlookSchema = v.object({
  estimate: v.nullable(ReturnEstimateSchema),
  irregular: v.optional(MonthRangeSchema),
});

export type ReturnOutlook = v.InferOutput<typeof ReturnOutlookSchema>;

/**
 * A returning show's next season, as the show page says it: the date TMDB
 * has for it, or, without one, its outlook
 */
export const NextSeasonOutlookSchema = v.union([
  v.object({ date: v.pipe(v.string(), v.isoDate()), season: CountSchema }),
  v.object({ ...ReturnOutlookSchema.entries, season: CountSchema }),
]);

export type NextSeasonOutlook = v.InferOutput<typeof NextSeasonOutlookSchema>;

/**
 * `GET /series/:id`: the show's details and, for a returning show with no
 * episode to air yet, its next season (Information, the Remote's big key)
 */
export type SeriesDetails = TvSeries &
  Readonly<{ nextSeason?: NextSeasonOutlook }>;
