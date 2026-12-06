import {
  type BulkLibraryOp,
  type LibraryShelf,
  type LibrarySort,
  librarySortsOf,
  type WatchingFilter,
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

/**
 * The eight shelves (the nav's order is `LIBRARY_SHELVES`). The line is
 * static in the shell, so there is no count in All's line.
 */
export const SHELVES: Readonly<Record<LibraryShelf, ShelfMeta>> = {
  all: {
    action: null,
    chip: 'All',
    description:
      'Everything you’ve touched, each series once, across the shelves.',
    glyph: showGlyph,
    label: 'All series',
    visitorNoun: 'series, each one once',
  },
  favourites: {
    action: {
      glyph: trashGlyph,
      label: 'Remove from favourites',
      op: 'favourites-remove',
      short: 'Remove',
    },
    chip: 'Favourites',
    description: 'Your favourite series. The first five lead your overview.',
    glyph: heartGlyph,
    label: 'Favourites',
    visitorNoun: 'favourites',
  },
  finished: {
    action: {
      glyph: heartGlyph,
      label: 'Add to favourites',
      op: 'favourites-add',
      short: 'Favourite',
    },
    chip: 'Finished',
    description:
      'Every series watched to its last aired episode. Returning ones also wait in Coming up.',
    glyph: completeGlyph,
    label: 'Finished',
    visitorNoun: 'finished series',
  },
  stopped: {
    action: {
      glyph: playGlyph,
      label: 'Watching again',
      op: 'resume',
      short: 'Watching again',
    },
    chip: 'Stopped',
    description: 'Series you stopped watching, and where.',
    glyph: stopGlyph,
    label: 'Stopped',
    visitorLine: 'stopped series, and where each one stopped.',
    visitorNoun: 'stopped series',
  },
  'up-to-date': {
    action: {
      glyph: heartGlyph,
      label: 'Add to favourites',
      op: 'favourites-add',
      short: 'Favourite',
    },
    chip: 'Up to date',
    description:
      'Series you’ve caught up on that are still running. They wait in Coming up too.',
    glyph: checkGlyph,
    label: 'Up to date',
    visitorNoun: 'up-to-date series',
  },
  watching: {
    action: {
      glyph: stopGlyph,
      label: 'Stopped watching',
      op: 'stop',
      short: 'Stopped',
    },
    chip: 'Watching',
    description: 'Every series you’re in the middle of, last watched first.',
    glyph: progressGlyph,
    label: 'Watching',
    visitorNoun: 'series in progress',
  },
  watchlist: {
    action: {
      glyph: trashGlyph,
      label: 'Remove from watchlist',
      op: 'watchlist-remove',
      short: 'Remove',
    },
    chip: 'Watchlist',
    description:
      'Saved and not started. A series leaves when you start it. Oldest first is the pruning view.',
    glyph: bookmarkGlyph,
    label: 'Watchlist',
    visitorNoun: 'watchlist',
  },
};

const SORT_LABEL: Readonly<Record<LibrarySort, string>> = {
  active: 'Recently active',
  az: 'A–Z',
  back: 'Back soonest',
  binge: 'Binge day',
  last: 'Last watched',
  left: 'Most left',
  newest: 'Newest added',
  oldest: 'Oldest added',
  recent: 'Recently added',
};

/** `recent` on the shelves whose date isn't when a series was added */
const RECENT_LABEL: Readonly<Partial<Record<LibraryShelf, string>>> = {
  finished: 'Recently finished',
  stopped: 'Recently stopped',
  'up-to-date': 'Recently caught up',
};

/** "Recently finished" / "Recently caught up" / "Recently added"…: `recent` per shelf */
export function sortLabel(shelf: LibraryShelf, sort: LibrarySort): string {
  if (sort === 'recent') {
    return RECENT_LABEL[shelf] ?? SORT_LABEL.recent;
  }
  return SORT_LABEL[sort];
}

/** The shelf's sorts, or its filter's, the default first */
export const sortsOf = (
  shelf: LibraryShelf,
  filter: WatchingFilter | null = null,
): ReadonlyArray<LibrarySort> => librarySortsOf(shelf, filter);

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

/**
 * A visitor's line: "rowan’s favourites. The green ones
 * are new to you: + saves one to your watchlist."
 */
export const visitorDescription = (shelf: LibraryShelf, username: string) =>
  `${username}’s ${
    SHELVES[shelf].visitorLine ??
    `${SHELVES[shelf].visitorNoun}. The green ones are new to you: + saves one to your watchlist.`
  }`;

const NUMBER_WORDS = ['', 'one', 'two', 'three', 'four', 'five'];

/** "Series you’ve watched to the end. You marked these two as seen in Get started." */
export function seenOnlyLine(count: number): string {
  const these =
    count === 1 ? 'this one' : `these ${NUMBER_WORDS[count] ?? count}`;
  return `Series you’ve watched to the end. You marked ${these} as seen in Get started.`;
}
