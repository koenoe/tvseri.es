import type { LibraryShelf } from '@tvseri.es/schemas';
import {
  bookmarkGlyph,
  checkGlyph,
  completeGlyph,
  heartGlyph,
  progressGlyph,
  showGlyph,
  stopGlyph,
} from '@/components/ui/icon/glyphs';
import type { Glyph, ToggleGlyph } from '@/components/ui/icon/types';
import {
  OWNER_EMPTY_COPY,
  visitorEmptyTitle,
  watchlistEmptyCopy,
} from './shelfCopy';

export type ShelfEmptyCopy = Readonly<{
  glyph: Glyph | ToggleGlyph;
  title: string;
  sub?: string;
}>;

const EMPTY_GLYPH: Readonly<Record<LibraryShelf, Glyph | ToggleGlyph>> = {
  all: showGlyph,
  favourites: heartGlyph,
  finished: completeGlyph,
  stopped: stopGlyph,
  'up-to-date': checkGlyph,
  watching: progressGlyph,
  watchlist: bookmarkGlyph,
};

const entry = (shelf: LibraryShelf): ShelfEmptyCopy => ({
  ...OWNER_EMPTY_COPY[shelf],
  glyph: EMPTY_GLYPH[shelf],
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
  glyph: EMPTY_GLYPH.watchlist,
});

export { visitorEmptyTitle };
