/**
 * The viewer's show ids per list (`GET /me/library-ids`), for Watched labels,
 * In progress state, relation pills and `+` buttons on cached pages.
 */
export type LibraryIds = Readonly<{
  favorites: ReadonlyArray<number>;
  inProgress: ReadonlyArray<number>;
  /**
   * Caught up: Finished and Up to date together, so "seen it", the taste
   * match and New to you treat both alike (`upToDate` tells them apart)
   */
  watched: ReadonlyArray<number>;
  watchlist: ReadonlyArray<number>;
  /**
   * The part of `watched` that is Up to date (caught up on a series still
   * running). Optional while the web and the API deploy apart.
   */
  upToDate?: ReadonlyArray<number>;
  /**
   * The shows they stopped (`isStopped`), whatever list holds them: the
   * taste match's both-stopped, the relation pills' "You both stopped it".
   * Every API read carries it; a fixture or an older copy may not.
   */
  stopped?: ReadonlyArray<number>;
  /**
   * Every show "Seen it before?" is done for (`GET /me/library-ids` only):
   * a regular episode watched or skipped, or the prompt answered; also the
   * shows taken out of In progress by hand, which no list holds.
   * Absent on the other reads of these ids (circle, match).
   */
  started?: ReadonlyArray<number>;
}>;

/** The ids the taste match compares: the lists and the stops */
export type TasteIds = LibraryIds &
  Readonly<{ stopped: ReadonlyArray<number> }>;

/** The four lists a mark can change (`started`, `stopped` and the `upToDate` subset only come from the API) */
export type LibraryList = Exclude<
  keyof LibraryIds,
  'started' | 'stopped' | 'upToDate'
>;
