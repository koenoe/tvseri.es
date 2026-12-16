import type { LibraryIds, TvSeries } from '@tvseri.es/schemas';

/** Posters offered: the Library's day-0 grid draws a row of them */
const SHOWS = 8;

export type SeenShow = Pick<TvSeries, 'id' | 'posterImage' | 'title'>;

/**
 * The shows to offer as seen: none the viewer has in a list; without the
 * library, none at all. Trimmed to what a tile draws: they cross to the
 * client, never whole shows.
 */
export function unseenShows(
  shows: ReadonlyArray<SeenShow>,
  library: LibraryIds | null,
): ReadonlyArray<SeenShow> {
  if (!library) {
    return [];
  }
  const known = new Set([
    ...library.favorites,
    ...library.inProgress,
    ...library.watched,
    ...library.watchlist,
  ]);
  return shows
    .filter((show) => !known.has(show.id))
    .slice(0, SHOWS)
    .map(({ id, posterImage, title }) => ({ id, posterImage, title }));
}
