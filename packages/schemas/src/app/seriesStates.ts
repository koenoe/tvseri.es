import * as v from 'valibot';

/**
 * The viewer's state of one series, as the web's marking control draws it
 * on a Spotlight, a decade's card or a list (`MarkControl`): `new` is the
 * pair ("+ Watchlist", "Seen it"); every other state is one button.
 */
const AppSeriesStateSchema = v.strictObject({
  /**
   * The one button's words (`MarkSingle`): "On watchlist"; "Continue S02E04"
   * with "3 of 15"; "Up to date" with "Tue Nov 17"; "Finished", whose fact is
   * the tile's own seasons (the landing's `seasons`), so null here. `fact`
   * null: the label alone. null for `new`: the pair
   */
  face: v.nullable(
    v.strictObject({
      fact: v.nullable(v.string()),
      label: v.string(),
    }),
  ),
  /**
   * `watchlist`: on it, not started. `watching`: an aired episode still to
   * watch. `up-to-date`: everything aired watched, the series still coming.
   * `finished`: everything watched, nothing more expected
   */
  kind: v.picklist(['finished', 'new', 'up-to-date', 'watching', 'watchlist']),
  /** The episode Continue opens; null otherwise, or when its facts couldn't be read (Continue opens the series) */
  next: v.nullable(v.strictObject({ episode: v.number(), season: v.number() })),
  /** The watchlist entry, kept in every state (parked, so false, once started) */
  onWatchlist: v.boolean(),
  seriesId: v.number(),
});

/**
 * `GET /api/app/me/series-states?ids=1,2,3` (1 to 60 ids): the viewer's
 * state of each asked series, one per id in the asked order, read as the
 * web's controls read theirs (`loadSeriesStates`). A failed read is a 502,
 * never "new to you".
 */
export const AppSeriesStatesSchema = v.strictObject({
  states: v.array(AppSeriesStateSchema),
});

export type AppSeriesStates = v.InferOutput<typeof AppSeriesStatesSchema>;
