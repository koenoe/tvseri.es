/**
 * A network's usual months from a show's first premiere to its second, by
 * TMDB network id: all a show with one premiere has to go on for "probably
 * back" (`returnOutlook`). Seasons that premiered in the same month count
 * as one premiere, so a show split into parts uses it too. Rough numbers
 * set by hand, not measured: the words stay coarse ("probably 2027") and
 * Low. A network missing here gives such shows no estimate. Shows with
 * premieres in two or more months never use it: their own gaps say more.
 */
export const NETWORK_SECOND_SEASON_MONTHS: Readonly<Record<number, number>> = {
  /** BBC One */
  4: 24,
  /** HBO */
  49: 26,
  /** FX */
  88: 14,
  /** Netflix */
  213: 22,
  /** Hulu */
  453: 14,
  /** Prime Video */
  1024: 24,
  /** Sky Atlantic */
  1063: 24,
  /** Apple TV */
  2552: 22,
  /** Disney+ */
  2739: 20,
  /** Max */
  3186: 26,
  /** Peacock */
  3353: 18,
  /** Paramount+ */
  4330: 14,
};
