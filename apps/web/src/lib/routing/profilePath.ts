import type { LibraryFilter, LibraryShelf } from '@tvseri.es/schemas';

/**
 * The pages under `/u/{username}` ('' = the overview). Typed, so a link to
 * one of the old pages (In progress, Favourites, Social…) can't be built:
 * those URLs only live on as redirects.
 */
export type ProfileSegment =
  | ''
  | 'calendar'
  | 'circle'
  | 'history'
  | 'library'
  | `library/${LibraryShelf}`;

/**
 * A user's profile URL: `/u/{username}` (the overview) or
 * `/u/{username}/{segment}` (`calendar`, `history`, `circle`, `library`,
 * `library/{shelf}`), the username encoded. The Library's links go through
 * `libraryPath`; Stats has its own builder, `statsPath`.
 */
export default function profilePath(
  username: string,
  segment: ProfileSegment = '',
): string {
  return `/u/${encodeURIComponent(username)}${segment ? `/${segment}` : ''}`;
}

/**
 * A Library URL: `/u/{username}/library` (the default shelf: yours opens on
 * Watching, someone else's on Favourites), or a shelf with a visitor's
 * filter: `libraryPath('edw1n', 'favourites', { with: 'new' })`.
 */
export function libraryPath(
  username: string,
  shelf?: LibraryShelf,
  query: Readonly<{ with?: LibraryFilter }> = {},
): string {
  const path = profilePath(username, shelf ? `library/${shelf}` : 'library');
  return query.with ? `${path}?with=${query.with}` : path;
}
