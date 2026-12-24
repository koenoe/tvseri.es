import * as v from 'valibot';

/**
 * `GET /api/app/me/ledger/[id]`: Season ledger for a single series: each
 * season's watched stretches, and the individual open missing episodes in
 * order (what lies between two stretches). A season that hasn't aired has no
 * stretch and no hole.
 */

const AppLedgerRunSchema = v.strictObject({
  from: v.number(),
  /** Always this one, for the builds that require it */
  kind: v.literal('watched'),
  to: v.number(),
});

const AppLedgerSeasonSchema = v.strictObject({
  episodeCount: v.number(),
  runs: v.array(AppLedgerRunSchema),
  season: v.number(),
});

const AppLedgerHoleSchema = v.strictObject({
  /** `YYYY-MM-DD`, '' when unknown */
  airDate: v.string(),
  /** "Aired Feb 2005" or "Air date unknown" */
  airDateText: v.string(),
  /** `S02E05` */
  code: v.string(),
  episode: v.number(),
  season: v.number(),
});

export const AppProfileLedgerSchema = v.strictObject({
  holes: v.array(AppLedgerHoleSchema),
  openCount: v.number(),
  poster: v.string(),
  seasonCount: v.number(),
  seasons: v.array(AppLedgerSeasonSchema),
  seriesId: v.number(),
  title: v.string(),
});

export type AppProfileLedger = v.InferOutput<typeof AppProfileLedgerSchema>;
