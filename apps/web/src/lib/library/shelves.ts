import type {
  BulkLibraryOp,
  LibraryShelf,
  WatchingFilter,
} from '@tvseri.es/schemas';

import {
  bingeGlyph,
  bookmarkGlyph,
  checkGlyph,
  clockGlyph,
  completeGlyph,
  heartGlyph,
  playGlyph,
  progressGlyph,
  showGlyph,
  stopGlyph,
  trashGlyph,
} from '@/components/ui/icon/glyphs';
import type { Glyph, ToggleGlyph } from '@/components/ui/icon/types';

import {
  SHELVES_COPY,
  seenOnlyLine,
  sortLabel,
  sortsOf,
  visitorDescription,
} from './shelfCopy';

type Action = Readonly<{
  glyph: Glyph | ToggleGlyph;
  label: string;
  op: BulkLibraryOp;
  /** The phone's action bar */
  short: string;
}>;

export type ShelfMeta = Readonly<{
  /** The shelf nav's and the header's name ("All series") */
  label: string;
  /** The phone chip's name ("All") */
  chip: string;
  glyph: Glyph | ToggleGlyph;
  /** The owner's line under the header */
  description: string;
  /** What a visitor's line calls the shelf: "rowan’s favourites" */
  visitorNoun: string;
  /**
   * A visitor's whole line after the name, where the green-ones line
   * doesn't fit the shelf (Stopped is about where they stopped)
   */
  visitorLine?: string;
  /** The one action on a selection; none on All (mixed states) */
  action: Action | null;
}>;

const SHELF_GLYPH: Readonly<Record<LibraryShelf, Glyph | ToggleGlyph>> = {
  all: showGlyph,
  favourites: heartGlyph,
  finished: completeGlyph,
  stopped: stopGlyph,
  'up-to-date': checkGlyph,
  watching: progressGlyph,
  watchlist: bookmarkGlyph,
};

const ACTION_GLYPH: Readonly<Record<BulkLibraryOp, Glyph | ToggleGlyph>> = {
  'favourites-add': heartGlyph,
  'favourites-remove': trashGlyph,
  resume: playGlyph,
  stop: stopGlyph,
  unstop: playGlyph,
  'watchlist-add': bookmarkGlyph,
  'watchlist-remove': trashGlyph,
};

function shelfMeta(shelf: LibraryShelf): ShelfMeta {
  const copy = SHELVES_COPY[shelf];
  return {
    ...copy,
    action: copy.action
      ? { ...copy.action, glyph: ACTION_GLYPH[copy.action.op] }
      : null,
    glyph: SHELF_GLYPH[shelf],
  };
}

/**
 * The eight shelves (the nav's order is `LIBRARY_SHELVES`). The line is
 * static in the shell, so there is no count in All's line.
 */
export const SHELVES: Readonly<Record<LibraryShelf, ShelfMeta>> = {
  all: shelfMeta('all'),
  favourites: shelfMeta('favourites'),
  finished: shelfMeta('finished'),
  stopped: shelfMeta('stopped'),
  'up-to-date': shelfMeta('up-to-date'),
  watching: shelfMeta('watching'),
  watchlist: shelfMeta('watchlist'),
};

export { seenOnlyLine, sortLabel, sortsOf, visitorDescription };

/** Watching's Status rows (`WatchingStatus`): All, then each filter */
export const WATCHING_STATUS: Readonly<
  Record<
    WatchingFilter | 'all',
    Readonly<{ glyph: Glyph | ToggleGlyph; label: string }>
  >
> = {
  all: { glyph: progressGlyph, label: 'All' },
  snoozed: { glyph: clockGlyph, label: 'Snoozed' },
  waiting: { glyph: bingeGlyph, label: 'Waiting to binge' },
};
