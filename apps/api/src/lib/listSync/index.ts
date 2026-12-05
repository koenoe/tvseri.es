/**
 * List placement: which of WATCHED (Finished), UP_TO_DATE, IN_PROGRESS,
 * RESUMING_SOON and the watchlist a show is in for a user, derived from their
 * watched items, their skips, TMDB's aired count and whether the series is
 * over. One rule (`decideListState`, then
 * `listWrites`), applied in the mark request (`syncListsForMark`), by the
 * watched stream after every write (both through `resyncShow`), after a skip
 * or unskip (`syncListsForSkips`) and by the nightly job
 * (`validateUserLists`), which heals what they missed.
 */

export { createChangeBudget } from './budget';
export {
  MARK_SYNC_MS,
  placeIfUnlisted,
  syncListsForMark,
  syncListsForSkips,
} from './inRequest';
export { validateUserLists } from './nightly';
export { resyncShow } from './resync';
