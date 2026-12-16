import type { LibraryShelf, SetupPart } from '@tvseri.es/schemas';

/** The welcome's two poster-grid steps: the setup parts a shelf can fill */
export type ShelfPart = Extract<SetupPart, 'watched' | 'watching'>;

/**
 * Owner decisions 16 Dec 2026: each series counts once, by the shelf it
 * sits on. Watched is history: Up to date ("Seen it all" on a running
 * series), Finished and Stopped (a partial watch picked there). The
 * watchlist counts on Watching, the step that offers it; the views over
 * shelves on neither.
 */
const SHELF_PART: Readonly<Record<LibraryShelf, ShelfPart | null>> = {
  all: null,
  favourites: null,
  finished: 'watched',
  stopped: 'watched',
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
