/**
 * The profile Library: eight shelves over one user's lists and prefs.
 * `GET /user/:id/library` (counts) and `GET /user/:id/library/:shelf` (one
 * page of a shelf).
 */

import * as v from 'valibot';

import { NextSeasonOutlookSchema } from './return-estimate';
import { EpisodeCodeSchema } from './series-prefs';

/**
 * The shelves, in the shelf nav's order; every member sees each of them.
 * Up to date: caught up on a series still running (`caughtUpState`). A
 * snoozed series (`isSnoozed`) stays on Watching, under its Snoozed filter.
 */
export const LIBRARY_SHELVES = [
  'watching',
  'up-to-date',
  'watchlist',
  'stopped',
  'finished',
  'favourites',
  'all',
] as const;

export const LibraryShelfSchema = v.picklist(LIBRARY_SHELVES);

export type LibraryShelf = v.InferOutput<typeof LibraryShelfSchema>;

/**
 * Each shelf's sorts, the default first:
 * - `last` "Last watched", `left` "Most left", `az` "A–Z" (The/A/An ignored)
 * - `newest` / `oldest` "Newest / Oldest added"
 * - `recent`: "Recently finished" / "Recently caught up" / "Recently
 *   added" / "Recently stopped"
 * - `active` "Recently active"
 */
export const LIBRARY_SORTS = {
  all: ['active', 'az'],
  favourites: ['recent', 'az'],
  finished: ['recent', 'az'],
  stopped: ['recent', 'az'],
  'up-to-date': ['recent', 'az'],
  watching: ['last', 'left', 'az'],
  watchlist: ['newest', 'oldest', 'az'],
} as const satisfies Readonly<
  Record<LibraryShelf, readonly [string, ...string[]]>
>;

/**
 * Watching's filters (`?filter=`): `waiting` waits to binge the full season
 * while that holds (`waitingSeason`), `snoozed` is set aside until a date
 * (`isSnoozed`). None is all of Watching.
 */
export const WATCHING_FILTERS = ['waiting', 'snoozed'] as const;

export const WatchingFilterSchema = v.picklist(WATCHING_FILTERS);

export type WatchingFilter = v.InferOutput<typeof WatchingFilterSchema>;

/**
 * Each Watching filter's sorts, the default first: `binge` "Binge day" (the
 * day all of the season is out, undated last), `back` "Back soonest" (when
 * the snooze runs out)
 */
export const WATCHING_FILTER_SORTS = {
  snoozed: ['back', 'az'],
  waiting: ['binge', 'az'],
} as const satisfies Readonly<
  Record<WatchingFilter, readonly [string, ...string[]]>
>;

export type LibrarySort =
  | (typeof LIBRARY_SORTS)[LibraryShelf][number]
  | (typeof WATCHING_FILTER_SORTS)[WatchingFilter][number];

const LIBRARY_SORT_VALUES = [
  'last',
  'left',
  'az',
  'newest',
  'oldest',
  'recent',
  'active',
  'binge',
  'back',
] as const satisfies ReadonlyArray<LibrarySort>;

/** A shelf's sorts, or Watching's under a filter; the default first */
export const librarySortsOf = (
  shelf: LibraryShelf,
  filter: WatchingFilter | null = null,
): readonly [LibrarySort, ...LibrarySort[]] =>
  shelf === 'watching' && filter
    ? WATCHING_FILTER_SORTS[filter]
    : LIBRARY_SORTS[shelf];

export const isLibrarySortOf = (
  shelf: LibraryShelf,
  sort: string,
  filter: WatchingFilter | null = null,
): sort is LibrarySort =>
  (librarySortsOf(shelf, filter) as ReadonlyArray<string>).includes(sort);

/** The visitor filters: `new` = in none of the viewer's lists; `shared` = in the viewer's finished, in progress or favourites */
export const LIBRARY_FILTERS = ['new', 'shared'] as const;

export type LibraryFilter = (typeof LIBRARY_FILTERS)[number];

/** The A–Z rail: `#` (digits and non-Latin titles, first) then a to z */
export const LIBRARY_LETTERS = [
  '#',
  ...'abcdefghijklmnopqrstuvwxyz'.split(''),
] as const;

/** Tiles per read (24) and the most a read may ask for */
export const LIBRARY_PAGE_SIZE = 24;

/** `q` after trimming */
export const LIBRARY_FIND_MAX = 100;

/** `cursor` / `before` */
const LIBRARY_CURSOR_MAX = 512;

/**
 * `GET /user/:id/library/:shelf` query. Strict: anything off is a 400 (the
 * web parses its URL leniently and only sends valid values). `sort` is also
 * checked against the shelf's own set (or its filter's) by the route, and
 * `filter` is Watching's only.
 */
export const LibraryQuerySchema = v.pipe(
  v.object({
    before: v.optional(v.pipe(v.string(), v.maxLength(LIBRARY_CURSOR_MAX))),
    cursor: v.optional(v.pipe(v.string(), v.maxLength(LIBRARY_CURSOR_MAX))),
    filter: v.optional(WatchingFilterSchema),
    /** Only with `sort=az`: start at this letter (`#` is sent as `%23`) */
    from: v.optional(v.pipe(v.string(), v.regex(/^[a-z#]$/))),
    limit: v.optional(
      v.pipe(
        v.string(),
        v.regex(/^\d{1,2}$/, 'limit is 1 to 24'),
        v.transform(Number),
        v.minValue(1),
        v.maxValue(LIBRARY_PAGE_SIZE),
      ),
    ),
    q: v.optional(v.pipe(v.string(), v.trim(), v.maxLength(LIBRARY_FIND_MAX))),
    sort: v.optional(v.picklist(LIBRARY_SORT_VALUES)),
    with: v.optional(v.picklist(LIBRARY_FILTERS)),
  }),
  v.check(
    (query) => !(query.cursor && query.before),
    'Send cursor or before, not both',
  ),
  v.check(
    (query) => query.from === undefined || query.sort === 'az',
    'from only works with sort=az',
  ),
);

const TimeSchema = v.number();

/** The owner's progress in an in-progress show: regular episodes only (no specials) */
export const LibraryProgressSchema = v.object({
  /** Aired regular episodes */
  aired: v.number(),
  /** The current season is out but not complete and its next episode has a date ("1 new · airing") */
  airing: v.boolean(),
  /** The season of the most recently watched regular episode ("Watching S02") */
  lastSeason: v.nullable(v.number()),
  /** The highest regular episode watched ("Stopped at S04E11") */
  lastWatched: v.nullable(EpisodeCodeSchema),
  /** The first aired episode with no mark (watched or skipped) */
  next: v.nullable(EpisodeCodeSchema),
  /** Every regular episode, aired or not */
  total: v.number(),
  /** Aired, not watched, not skipped ("5 to go") */
  toWatch: v.number(),
  /**
   * Waiting to binge the full season (`waitingSeason`): the binge day, "All
   * 10 out Fri Dec 18" in place of "3 new"; `date` null while it isn't
   * dated, `count` the season's size (absent when its read failed, or from
   * an API before it). Absent when not waiting
   */
  waiting: v.optional(
    v.object({ count: v.optional(v.number()), date: v.nullable(v.string()) }),
  ),
  /** Distinct regular episodes watched */
  watched: v.number(),
});

export type LibraryProgress = v.InferOutput<typeof LibraryProgressSchema>;

const LibraryItemFactsSchema = v.object({
  /** At least one regular episode has aired */
  hasAired: v.boolean(),
  /**
   * The season TMDB lists after the last one to air, for a returning show
   * ("S02 renewed"); null otherwise (`seasonsOutlook`)
   */
  renewedSeason: v.optional(v.nullable(v.number())),
  /** Regular seasons */
  seasonCount: v.number(),
  /** TMDB status: Returning Series, Ended, Canceled... */
  status: v.string(),
  /** Minutes, an estimate; null when unknown */
  totalRuntime: v.nullable(v.number()),
  /** TMDB type: Scripted, Miniseries... */
  type: v.nullable(v.string()),
});

/**
 * Which shelves a show sits on (a show can sit on two). `snoozed` and
 * `upToDate` are optional on the wire while the web and the API deploy
 * apart; absent reads as false.
 */
export const LibraryOnSchema = v.object({
  favourite: v.boolean(),
  /** Caught up on a series that is over */
  finished: v.boolean(),
  /** In progress and snoozed (`isSnoozed`), not stopped: still on Watching */
  snoozed: v.optional(v.boolean()),
  /** Stopped (`isStopped`), for owner and visitors alike */
  stopped: v.boolean(),
  /** Caught up on a series still running (`caughtUpState`) */
  upToDate: v.optional(v.boolean()),
  /** In progress and not stopped (a snoozed one too) */
  watching: v.boolean(),
  watchlist: v.boolean(),
});

export type LibraryOn = v.InferOutput<typeof LibraryOnSchema>;

export const LibraryItemSchema = v.object({
  /** ms: the shelf's own date, the one its date sorts use (All: the latest of the show's dates) */
  addedAt: TimeSchema,
  /** null when TMDB doesn't know the show (yet) */
  facts: v.nullable(LibraryItemFactsSchema),
  /** ms, or null when not finished */
  finishedAt: v.nullable(TimeSchema),
  id: v.number(),
  on: LibraryOnSchema,
  /** '' when the show has no poster */
  posterImage: v.string(),
  /** In-progress shows on Watching, Stopped and Favourites; null elsewhere */
  progress: v.nullable(LibraryProgressSchema),
  /**
   * On Up to date: when the series is back, as the show page's Next season says
   * and words it (`nextSeasonOutlook`, "S05 · probably Mar 2027"): TMDB's date
   * (while a season airs, its next episode's), else `estimate` (null without a
   * guess). Absent elsewhere, and when no coming season is known.
   */
  returns: v.optional(NextSeasonOutlookSchema),
  slug: v.string(),
  /**
   * On Watching, a snoozed series: when the snooze runs out (ms), as stored,
   * so the tile says when it is back without working the date out again.
   * Absent elsewhere.
   */
  snoozedUntil: v.optional(TimeSchema),
  /**
   * Where the show was stopped ("S03E02 · Dec 2026"); null when it isn't
   * stopped, or nothing regular of it is watched (`on.stopped` still says it)
   */
  stoppedAt: v.nullable(v.object({ at: TimeSchema, code: EpisodeCodeSchema })),
  title: v.string(),
  /**
   * Finished and every regular episode marked "I don't remember" (Get
   * started's "Seen it"): the tile says "Seen, no date". Set on Finished
   * and Favourites; absent elsewhere.
   */
  undated: v.optional(v.boolean()),
});

export type LibraryItem = v.InferOutput<typeof LibraryItemSchema>;

export const LibraryPageSchema = v.object({
  /** How many entries of the ordered result sit above `items[0]` (0 at the top; the "A–O · 131 shows" row) */
  before: v.number(),
  /** The visitor filter counts over the shelf (before `q`); null for the owner */
  filters: v.nullable(v.object({ new: v.number(), shared: v.number() })),
  items: v.array(LibraryItemSchema),
  /** The rail's live letters: initials present in the result (`#` first) */
  letters: v.array(v.picklist(LIBRARY_LETTERS)),
  /** `?cursor=` for the page after; null at the end */
  nextCursor: v.nullable(v.string()),
  /** `?before=` for the page above; null at the top */
  prevCursor: v.nullable(v.string()),
  /** Entries matching the shelf, `filter`, `with` and `q` */
  total: v.number(),
  /**
   * Watching's filter counts over the whole shelf (before `filter`, `with`
   * and `q`): all of it, waiting to binge and snoozed. Absent on the other
   * shelves, and from an API before the filters.
   */
  watchingFilters: v.optional(
    v.object({ all: v.number(), snoozed: v.number(), waiting: v.number() }),
  ),
});

export type LibraryPage = v.InferOutput<typeof LibraryPageSchema>;

/** Up to date is optional on the wire while the web and the API deploy apart. */
export const LibraryCountsSchema = v.object({
  all: v.number(),
  favourites: v.number(),
  finished: v.number(),
  stopped: v.number(),
  'up-to-date': v.optional(v.number()),
  watching: v.number(),
  watchlist: v.number(),
});

export type LibraryCounts = v.InferOutput<typeof LibraryCountsSchema>;

/** `GET /user/:id/library` */
export const LibrarySummarySchema = v.object({
  counts: LibraryCountsSchema,
});

export type LibrarySummary = v.InferOutput<typeof LibrarySummarySchema>;
