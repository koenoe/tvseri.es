/**
 * The viewer's show ids per list (`GET /me/library-ids`), for Watched labels,
 * In progress state, relation pills and `+` buttons on cached pages.
 */
export type LibraryIds = Readonly<{
  favorites: ReadonlyArray<number>;
  inProgress: ReadonlyArray<number>;
  watched: ReadonlyArray<number>;
  watchlist: ReadonlyArray<number>;
  /**
   * Every show "Seen it before?" is done for (`GET /me/library-ids` only):
   * a regular episode watched or skipped, or the prompt answered; also the
   * shows taken out of In progress by hand, which no list holds.
   * Absent on the other reads of these ids (circle, match).
   */
  started?: ReadonlyArray<number>;
}>;

/** The four lists a mark can change (`started` only comes from the API) */
export type LibraryList = Exclude<keyof LibraryIds, 'started'>;
