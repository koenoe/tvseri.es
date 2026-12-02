import * as v from 'valibot';

/** YYYY-MM */
const MonthSchema = v.string();

const GapRangeSchema = v.object({ max: v.number(), min: v.number() });

/**
 * What the reason line says: the month a show keeps coming back in (the
 * months its premieres fell in, since the year that run began), the gaps
 * between its premieres (the last four), or, after one season, its
 * network's usual first-to-second gap
 */
const ReturnBasisSchema = v.variant('kind', [
  v.object({
    kind: v.literal('month'),
    months: v.array(v.number()),
    since: v.number(),
  }),
  v.object({
    count: v.number(),
    kind: v.literal('gaps'),
    max: v.number(),
    min: v.number(),
  }),
  v.object({
    kind: v.literal('network'),
    months: v.number(),
    network: v.string(),
  }),
]);

/**
 * When a renewed show without a date is probably back
 * (`returnEstimate()` in `@tvseri.es/utils`). Never stored: worked out on
 * each read from the show's premieres, so a rule change ships with the code.
 */
export const ReturnEstimateSchema = v.object({
  basis: ReturnBasisSchema,
  /** What the order sorts on: the show's own rhythm, past when it is due */
  centre: MonthSchema,
  confidence: v.picklist(['high', 'medium', 'low']),
  /** The window passed with no date: no new guess, "later than usual" */
  late: v.boolean(),
  /** TMDB lists the coming season with this many episodes, which raised the confidence a step */
  listed: v.optional(v.number()),
  /** What the words come from: never before next month, unless late */
  window: v.object({ from: MonthSchema, to: MonthSchema }),
});

export type ReturnEstimate = v.InferOutput<typeof ReturnEstimateSchema>;
export type ReturnConfidence = ReturnEstimate['confidence'];

/**
 * A returning show's next season without a date, as the show page says it:
 * its estimate, or null with why (gaps too far apart, or one season on a
 * network with no usual gap: `irregular` absent)
 */
export const NextSeasonOutlookSchema = v.object({
  estimate: v.nullable(ReturnEstimateSchema),
  irregular: v.optional(GapRangeSchema),
  season: v.number(),
});

export type NextSeasonOutlook = v.InferOutput<typeof NextSeasonOutlookSchema>;
