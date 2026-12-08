import type { LibraryIds, TvSeries } from '@tvseri.es/schemas';

/** Posters in Already seen: eight, a row on desktop */
const SHOWS = 8;
/** Trending shows read, so eight remain after leaving out the viewer's own */
const CANDIDATES = 20;

export type SeenShow = Pick<TvSeries, 'id' | 'posterImage' | 'title'>;

/**
 * The shows to offer: none the viewer has in a list, none another day-one
 * block shows (`taken`); without the library, none at all. Trimmed to what
 * a tile draws: they cross to the client, never whole shows.
 */
export function unseenShows(
  shows: ReadonlyArray<SeenShow>,
  library: LibraryIds | null,
  taken: ReadonlySet<number> = new Set(),
): ReadonlyArray<SeenShow> {
  if (!library) {
    return [];
  }
  const known = new Set([
    ...library.favorites,
    ...library.inProgress,
    ...library.watched,
    ...library.watchlist,
    ...taken,
  ]);
  return shows
    .slice(0, CANDIDATES)
    .filter((show) => !known.has(show.id))
    .slice(0, SHOWS)
    .map(({ id, posterImage, title }) => ({ id, posterImage, title }));
}
