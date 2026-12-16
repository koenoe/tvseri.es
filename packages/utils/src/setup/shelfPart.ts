import type { LibraryShelf, SetupPart } from '@tvseri.es/schemas';

/** The welcome's two poster-grid steps: the setup parts a shelf can fill */
export type ShelfPart = Extract<SetupPart, 'watched' | 'watching'>;

/**
 * Owner decision 16 Dec 2026: each series counts once, by the shelf it sits
 * on (`listSync` decides it). Up to date is Watched's, so "Seen it all" on a
 * running series counts there; a season stop lands on Watching. The
 * watchlist counts on Watching, the step that offers it; Stopped, and the
 * views over shelves, on neither.
 */
const SHELF_PART: Readonly<Record<LibraryShelf, ShelfPart | null>> = {
  all: null,
  favourites: null,
  finished: 'watched',
  stopped: null,
  'up-to-date': 'watched',
  watching: 'watching',
  watchlist: 'watching',
};

/**
 * The one rule behind the welcome's Watching and Watched counts and the
 * setup parts of the same names, for the API, the web and the app (Core's
 * `WelcomeStanding`, replayed from `contract/rules/welcome-standing`)
 */
export const shelfPart = (shelf: LibraryShelf): ShelfPart | null =>
  SHELF_PART[shelf];
