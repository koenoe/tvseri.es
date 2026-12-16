import type { LibraryShelf } from '@tvseri.es/schemas';
import type { Glyph, ToggleGlyph } from '@/components/ui/icon/types';
import { OWNER_EMPTY_COPY, watchlistEmptyCopy } from './shelfCopy';
import { SHELF_GLYPH } from './shelves';

export type ShelfEmptyCopy = Readonly<{
  glyph: Glyph | ToggleGlyph;
  title: string;
  sub?: string;
}>;

const entry = (shelf: LibraryShelf): ShelfEmptyCopy => ({
  ...OWNER_EMPTY_COPY[shelf],
  glyph: SHELF_GLYPH[shelf],
});

export const OWNER_EMPTY: Readonly<Record<LibraryShelf, ShelfEmptyCopy>> = {
  all: entry('all'),
  favourites: entry('favourites'),
  finished: entry('finished'),
  stopped: entry('stopped'),
  'up-to-date': entry('up-to-date'),
  watching: entry('watching'),
  watchlist: entry('watchlist'),
};

/** The owner's empty Watchlist, by whether they have series under way */
export const watchlistEmpty = (underway: boolean): ShelfEmptyCopy => ({
  ...watchlistEmptyCopy(underway),
  glyph: SHELF_GLYPH.watchlist,
});
