import {
  type LibraryCounts,
  type LibraryOn,
  type LibraryShelf,
  SERIES_CIRCLE_STATES,
  type SeriesCircleState,
  type TasteIds,
  type WatchingNow,
} from '@tvseri.es/schemas';

/**
 * One show in a user's library: every list item of the show and its prefs,
 * merged; a stopped show in no list too. Dates are epoch ms; null = not on
 * that list.
 */
export type LibraryEntry = Readonly<{
  id: number;
  title: string;
  slug: string;
  posterPath: string | null;
  /** WATCHLIST `createdAt`: when it was added */
  watchlistAt: number | null;
  /** FAVORITES `createdAt`: when it was added */
  favouriteAt: number | null;
  /** WATCHED (Finished) `createdAt`: the show's latest watch when it finished */
  finishedAt: number | null;
  /** UP_TO_DATE `createdAt`: the show's latest watch when the viewer caught up */
  upToDateAt: number | null;
  /** IN_PROGRESS `createdAt`: the show's latest watch */
  activeAt: number | null;
  /**
   * When the show was stopped (`stoppedAtOf`'s date, else prefs `pausedAt`)
   * while it is (`isStopped`), whatever list holds it; null otherwise
   */
  stoppedAt: number | null;
  /**
   * When the show was snoozed (prefs `pausedAt`) while it is (`isSnoozed`
   * at the read); null otherwise
   */
  snoozedAt: number | null;
  /** When the snooze runs out, while it is snoozed; null otherwise */
  snoozedUntil: number | null;
  /** When wait-to-binge was set while the wait still holds; null/absent otherwise */
  waitingAt?: number | null;
}>;

/** In progress and not stopped: Watching, a snoozed show too */
const isWatching = (entry: LibraryEntry) =>
  entry.activeAt !== null && entry.stoppedAt === null;

/** Watching and not set aside by a snooze or wait-to-binge: what someone watches now */
const isWatchingNow = (entry: LibraryEntry) =>
  isWatching(entry) &&
  entry.snoozedAt === null &&
  (entry.waitingAt ?? null) === null;

/**
 * For owner and visitors alike: Watching leaves stopped shows out and keeps
 * snoozed ones (its Snoozed filter, `queryShelf`).
 */
export const isOnShelf = (
  entry: LibraryEntry,
  shelf: LibraryShelf,
): boolean => {
  switch (shelf) {
    case 'watching':
      return isWatching(entry);
    case 'up-to-date':
      return entry.upToDateAt !== null;
    case 'watchlist':
      return entry.watchlistAt !== null;
    case 'finished':
      return entry.finishedAt !== null;
    case 'favourites':
      return entry.favouriteAt !== null;
    case 'all':
      return true;
    case 'stopped':
      return entry.stoppedAt !== null;
  }
};

/** The latest of a show's dates: All's "Recently active" */
const latestDate = (entry: LibraryEntry): number =>
  Math.max(
    entry.activeAt ?? 0,
    entry.watchlistAt ?? 0,
    entry.favouriteAt ?? 0,
    entry.finishedAt ?? 0,
    entry.upToDateAt ?? 0,
    entry.stoppedAt ?? 0,
    entry.snoozedAt ?? 0,
  );

/** The shelf's own date for a show on it (the tile's `addedAt`, the date sorts' key) */
export const shelfDate = (entry: LibraryEntry, shelf: LibraryShelf): number => {
  switch (shelf) {
    case 'watching':
      return entry.activeAt ?? 0;
    case 'up-to-date':
      return entry.upToDateAt ?? 0;
    case 'watchlist':
      return entry.watchlistAt ?? 0;
    case 'finished':
      return entry.finishedAt ?? 0;
    case 'favourites':
      return entry.favouriteAt ?? 0;
    case 'stopped':
      return entry.stoppedAt ?? 0;
    case 'all':
      return latestDate(entry);
  }
};

export const shelvesOf = (entry: LibraryEntry): LibraryOn => ({
  favourite: entry.favouriteAt !== null,
  finished: entry.finishedAt !== null,
  snoozed: isWatching(entry) && entry.snoozedAt !== null,
  stopped: entry.stoppedAt !== null,
  upToDate: entry.upToDateAt !== null,
  watching: isWatching(entry),
  watchlist: entry.watchlistAt !== null,
});

/**
 * What a followed person does with a show, as the show page's Your circle
 * names it: their strongest shelf of the states' own order
 * (`SERIES_CIRCLE_STATES`), null on none. Watching leaves a stopped show
 * out and keeps a snoozed one (`shelvesOf`): still theirs to watch.
 */
export const circleStateOf = (on: LibraryOn): SeriesCircleState | null =>
  SERIES_CIRCLE_STATES.find(({ shelf }) => on[shelf])?.state ?? null;

/** All counts each show once. */
export const shelfCounts = (
  entries: ReadonlyArray<LibraryEntry>,
): LibraryCounts => {
  const count = (shelf: LibraryShelf) =>
    entries.filter((entry) => isOnShelf(entry, shelf)).length;
  return {
    all: entries.length,
    favourites: count('favourites'),
    finished: count('finished'),
    stopped: count('stopped'),
    'up-to-date': count('up-to-date'),
    watching: count('watching'),
    watchlist: count('watchlist'),
  };
};

/**
 * The show ids per list, as `getLibraryIds` reads them (stopped shows are
 * still in progress, and in `stopped` too; `watched` is caught up, Finished
 * and Up to date, with `upToDate` its part): what the taste match compares.
 */
export const toLibraryIds = (
  entries: ReadonlyArray<LibraryEntry>,
): TasteIds => {
  const ids = (date: (entry: LibraryEntry) => number | null) =>
    entries
      .filter((entry) => date(entry) !== null)
      .map((entry) => entry.id)
      .sort((a, b) => a - b);
  return {
    favorites: ids((entry) => entry.favouriteAt),
    inProgress: ids((entry) => entry.activeAt),
    stopped: ids((entry) => entry.stoppedAt),
    upToDate: ids((entry) => entry.upToDateAt),
    watched: ids((entry) => entry.finishedAt ?? entry.upToDateAt),
    watchlist: ids((entry) => entry.watchlistAt),
  };
};

/** What someone is watching now: their latest In progress show they haven't stopped or snoozed */
export const watchingNow = (
  entries: ReadonlyArray<LibraryEntry>,
): WatchingNow | null => {
  let latest: LibraryEntry | null = null;
  for (const entry of entries) {
    if (
      isWatchingNow(entry) &&
      (!latest ||
        (entry.activeAt ?? 0) > (latest.activeAt ?? 0) ||
        ((entry.activeAt ?? 0) === (latest.activeAt ?? 0) &&
          entry.id < latest.id))
    ) {
      latest = entry;
    }
  }
  return latest
    ? { seriesId: latest.id, slug: latest.slug, title: latest.title }
    : null;
};
