import type {
  BulkLibraryOp,
  LibraryCounts,
  LibraryShelf,
  LibrarySort,
} from '@tvseri.es/schemas';

export type ShelfCopyMeta = Readonly<{
  action: Readonly<{
    label: string;
    op: BulkLibraryOp;
    short: string;
  }> | null;
  chip: string;
  description: string;
  label: string;
  visitorLine?: string;
  visitorNoun: string;
}>;

/**
 * Pure shelf copy & metadata without UI glyph components so server-side
 * `/api/app/*` routes and web components share the exact same source of truth.
 */
export const SHELVES_COPY: Readonly<Record<LibraryShelf, ShelfCopyMeta>> = {
  all: {
    action: null,
    chip: 'All',
    description:
      'Everything you’ve touched, each series once, across the shelves.',
    label: 'All series',
    visitorNoun: 'series, each one once',
  },
  favourites: {
    action: {
      label: 'Remove from favourites',
      op: 'favourites-remove',
      short: 'Remove',
    },
    chip: 'Favourites',
    description: 'Your favourite series. The first five lead your overview.',
    label: 'Favourites',
    visitorNoun: 'favourites',
  },
  finished: {
    action: {
      label: 'Add to favourites',
      op: 'favourites-add',
      short: 'Favourite',
    },
    chip: 'Finished',
    description:
      'Every series watched to its last aired episode. Returning ones also wait in Coming up.',
    label: 'Finished',
    visitorNoun: 'finished series',
  },
  stopped: {
    action: {
      label: 'Watching again',
      op: 'resume',
      short: 'Watching again',
    },
    chip: 'Stopped',
    description: 'Series you stopped watching, and where.',
    label: 'Stopped',
    visitorLine: 'stopped series, and where each one stopped.',
    visitorNoun: 'stopped series',
  },
  'up-to-date': {
    action: {
      label: 'Add to favourites',
      op: 'favourites-add',
      short: 'Favourite',
    },
    chip: 'Up to date',
    description:
      'Series you’ve caught up on that are still running. They wait in Coming up too.',
    label: 'Up to date',
    visitorNoun: 'up-to-date series',
  },
  watching: {
    action: {
      label: 'Stopped watching',
      op: 'stop',
      short: 'Stopped',
    },
    chip: 'Watching',
    description: 'Every series you’re in the middle of, last watched first.',
    label: 'Watching',
    visitorNoun: 'series in progress',
  },
  watchlist: {
    action: {
      label: 'Remove from watchlist',
      op: 'watchlist-remove',
      short: 'Remove',
    },
    chip: 'Watchlist',
    description:
      'Saved and not started. A series leaves when you start it. Oldest first is the pruning view.',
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

const RECENT_LABEL: Readonly<Partial<Record<LibraryShelf, string>>> = {
  finished: 'Recently finished',
  stopped: 'Recently stopped',
  'up-to-date': 'Recently caught up',
};

export function sortLabel(shelf: LibraryShelf, sort: LibrarySort): string {
  if (sort === 'recent') {
    return RECENT_LABEL[shelf] ?? SORT_LABEL.recent;
  }
  return SORT_LABEL[sort];
}

export const visitorDescription = (shelf: LibraryShelf, username: string) =>
  `${username}’s ${
    SHELVES_COPY[shelf].visitorLine ??
    `${SHELVES_COPY[shelf].visitorNoun}. The green ones are new to you: + saves one to your watchlist.`
  }`;

export const OWNER_EMPTY_COPY: Readonly<
  Record<LibraryShelf, Readonly<{ sub?: string; title: string }>>
> = {
  all: {
    sub: 'Every series you mark, save or favourite lands here once.',
    title: 'Nothing here yet',
  },
  favourites: {
    sub: 'Your favourite series lead your profile.',
    title: 'No favourites yet',
  },
  finished: {
    sub: 'Series you watch to the end land here.',
    title: 'Nothing finished yet',
  },
  stopped: {
    sub: 'When you stop a series, it keeps your place here.',
    title: 'Nothing stopped',
  },
  'up-to-date': {
    sub: 'Series you’re caught up on, while more is coming, wait here.',
    title: 'Nothing to wait for',
  },
  watching: {
    sub: 'Start a series and it opens here.',
    title: 'Nothing in progress',
  },
  watchlist: {
    title: 'All clear. Everything you saved, you’ve started.',
  },
};

/**
 * An empty Watchlist says "All clear" for someone who has started a series on
 * any shelf: Watching, Up to date, Stopped (always a deliberate start) or
 * Finished (owner, 12 Dec: saved, then finished or stopped them all). Only
 * with none can't the list have been emptied by starting series, so the
 * plain line fits: day zero. A Finished shelf filled only by an import or a
 * sync counts too: the counts can't tell where a series came from, and
 * reading every watch's source for one empty line costs too much.
 */
export const hasStartedSeries = (
  counts: Readonly<
    Pick<LibraryCounts, 'finished' | 'stopped' | 'up-to-date' | 'watching'>
  >,
): boolean =>
  counts.watching +
    (counts['up-to-date'] ?? 0) +
    counts.stopped +
    counts.finished >
  0;

export const watchlistEmptyCopy = (
  started: boolean,
): Readonly<{ sub?: string; title: string }> =>
  started
    ? OWNER_EMPTY_COPY.watchlist
    : { sub: 'Series you save land here.', title: 'Nothing saved yet' };

export const visitorEmptyTitle = (shelf: LibraryShelf, username: string) =>
  shelf === 'stopped'
    ? `Nothing on ${username}’s Stopped shelf.`
    : `Nothing on ${username}’s ${SHELVES_COPY[shelf].visitorNoun} yet.`;

/** A find or a filter that matches nothing on the shelf */
export const noMatchLine = (shelf: LibraryShelf, q: string | undefined) =>
  q
    ? `Nothing in ${SHELVES_COPY[shelf].label} starts with “${q}”.`
    : 'Nothing here with this filter.';

const NUMBER_WORDS = ['', 'one', 'two', 'three', 'four', 'five'];

export function seenOnlyLine(count: number): string {
  const these =
    count === 1 ? 'this one' : `these ${NUMBER_WORDS[count] ?? count}`;
  return `Series you’ve watched to the end. You marked ${these} as seen during setup.`;
}
