/**
 * The Lists table's key formats, built here for every reader and writer. A
 * user's partition (`USER#<userId>`) holds list items (`LIST#`), per-show
 * prefs (`PREF#`), parked watchlist copies (`PARKED#`), per-show watch
 * summaries (`AGG#`) and what they are watching now (`WATCHING#NOW`). Never
 * change a format: stored items keep the one they were written with, and a
 * Query by prefix must not reach another kind.
 */

/**
 * `WATCHED` is Finished (caught up on a series that is over), `UP_TO_DATE`
 * caught up on one still running (`caughtUpState`). A default list missing
 * here would be written under `LIST#CUSTOM#`.
 */
const DEFAULT_LISTS: ReadonlyArray<string> = [
  'WATCHED',
  'WATCHLIST',
  'FAVORITES',
  'IN_PROGRESS',
  'RESUMING_SOON',
  'UP_TO_DATE',
];

/** Any list id but the default lists (a custom list's ULID) */
export const isCustomList = (listId: string) => !DEFAULT_LISTS.includes(listId);

export const userPk = (userId: string) => `USER#${userId}`;

/** Sort-key prefix of every list item (prefs, parked copies and summaries sit outside it) */
export const LIST_PREFIX = 'LIST#';

export const PREF_PREFIX = 'PREF#';

export const PREF_SERIES_PREFIX = `${PREF_PREFIX}SERIES#`;

/** Sort-key prefix of the per-show watch summaries and their meta row */
export const ROLLUP_PREFIX = 'AGG#';

export const ROLLUP_SHOW_PREFIX = `${ROLLUP_PREFIX}SHOW#`;

/** Sort key of the row that says every show has a summary */
export const ROLLUP_META_SK = `${ROLLUP_PREFIX}META`;

/** Sort-key prefix of one default list's items: `begins_with` for that list */
export const listItemPrefix = (listId: string) =>
  `${LIST_PREFIX}${listId}#ITEM#`;

/** A list item's sort key; a custom list's items sit under `LIST#CUSTOM#` */
export const listItemSk = (listId: string, id: number) =>
  isCustomList(listId)
    ? `${LIST_PREFIX}CUSTOM#${listId}#ITEM#${id}`
    : `${listItemPrefix(listId)}${id}`;

const LIST_ITEM_SK = /^LIST#([A-Z_]+)#ITEM#(\d+)$/;

export const parseListItemSk = (
  sk: string,
): Readonly<{ listId: string; id: number }> | null => {
  const match = LIST_ITEM_SK.exec(sk);
  return match ? { id: Number(match[2]), listId: match[1]! } : null;
};

/** The partition key of one user's list on gsi1, gsi2 and gsi3 */
export const listIndexPk = (userId: string, listId: string) =>
  `${LIST_PREFIX}${userId}#${listId}`;

/** The partition key on gsi4: every user's items for one show */
export const seriesIndexPk = (seriesId: number) => `SERIES#${seriesId}`;

export const prefSk = (seriesId: number) => `${PREF_SERIES_PREFIX}${seriesId}`;

const PREF_SK = /^PREF#SERIES#(\d+)$/;

export const parsePrefSk = (sk: string): number | null => {
  const match = PREF_SK.exec(sk);
  return match ? Number(match[1]) : null;
};

/** Sort-key prefix of the parked watchlist copies */
export const PARKED_WATCHLIST_PREFIX = 'PARKED#WATCHLIST#';

/** A parked watchlist copy's sort key (outside `LIST#` and `PREF#`) */
export const parkedWatchlistSk = (id: number) =>
  `${PARKED_WATCHLIST_PREFIX}${id}`;

/** The one item holding what the user is watching now, as others see it */
export const WATCHING_NOW_SK = 'WATCHING#NOW';
