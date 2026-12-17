/**
 * Brought in's boxes, shared by the list and its ghost so the ghost holds
 * the same room (`passes-spec` §1.4)
 */

/** "Brought in": `title3`, 2 above and 10 under */
export const BROUGHT_IN_HEAD = 'mt-0.5 mb-2.5 text-title-3';

/** The day: `overline`, `w80`, padded 10 / 6 / 4 (the first 4 on top) */
export const BROUGHT_IN_DAY =
  'px-1 pt-2.5 pb-1.5 text-overline text-white/80 uppercase [div:first-of-type>&]:pt-1';

/** A day's rows: `w5`, 16 corners, padded 2 down and 16 across */
export const BROUGHT_IN_FEED = 'rounded-16 bg-white/5 px-4 py-0.5';

/** Rows 8 apart (each 8 in), a `w7` hairline between (raw: no token) */
export const BROUGHT_IN_ROW =
  'not-first:shadow-[inset_0_1px_0_rgb(255_255_255/0.07)]';
