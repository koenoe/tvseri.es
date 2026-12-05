import type { ListItem } from '@tvseri.es/schemas';
import { isOver, lastWatchOf } from '@tvseri.es/utils';

import type { ReadEntry } from '@/lib/db/list';
import type { getWatchedBySeries } from '@/lib/db/watched';
import { cannotPlace } from '../plan';
import {
  PLACED_LISTS,
  type PlacedList,
  type Plan,
  placedListOf,
} from '../writes';

/**
 * The nightly job's decisions, apart from its reads and writes: which shows
 * it looks at and what it does with each, given what it read and the time.
 */

export type WatchedBySeries = Awaited<
  ReturnType<typeof getWatchedBySeries>
>['bySeries'];

/** The placed lists as the nightly job read them, each show's `createdAt` */
export type PlacedLists = Readonly<
  Record<PlacedList, ReadonlyMap<number, number | undefined>>
>;

/** The placed lists a show is in, as read */
export const listsOf = (placed: PlacedLists, seriesId: number) =>
  PLACED_LISTS.filter((listId) => placed[listId].has(seriesId));

/**
 * The caught-up lists: Up to date, and Finished as a show renewed since it
 * was finished is still in it
 */
export type CaughtUpList = Extract<PlacedList, 'UP_TO_DATE' | 'WATCHED'>;

/** A caught-up show as the nightly job read it: its list and its item there */
export type CaughtUpRead = Readonly<{ listId: CaughtUpList; read: ReadEntry }>;

/**
 * A show already where it belongs: its plan's list. A running series in
 * Finished doesn't (a renewal): it moves to Up to date, its place kept.
 */
export const staysIn = (from: PlacedList, to: PlacedList | null) => to === from;

/** A Finished item whose status says the series runs on (a renewal) */
export const isReturning = (item: Pick<ListItem, 'status'>) =>
  item.status === 'Returning Series';

/**
 * The caught-up shows the nightly job checks, with the list each was read
 * in: every Up to date show, and the Finished shows not over. Those are
 * Finished shows renewed since: their list item says Returning Series, or
 * their stored facts say the series is not over (`isOver`; TMDB calls a show
 * Canceled while its last episodes air). A show without stored facts is
 * judged by its item. A show in both lists is left to the reconcile.
 */
export const caughtUpShowsOf = <T extends Pick<ListItem, 'id' | 'status'>>({
  facts,
  finished,
  upToDate,
}: Readonly<{
  upToDate: ReadonlyArray<T>;
  finished: ReadonlyArray<T>;
  /** Stored facts of the Finished shows that aren't `isReturning` */
  facts: ReadonlyMap<number, Parameters<typeof isOver>[0]>;
}>): ReadonlyArray<Readonly<{ item: T; listId: CaughtUpList }>> => {
  const notOver = (item: T) => {
    const show = facts.get(item.id);
    return show !== undefined && !isOver(show);
  };
  const upToDateIds = new Set(upToDate.map((item) => item.id));
  const finishedIds = new Set(finished.map((item) => item.id));
  return [
    ...upToDate
      .filter((item) => !finishedIds.has(item.id))
      .map((item) => ({ item, listId: 'UP_TO_DATE' as const })),
    ...finished
      .filter(
        (item) =>
          !upToDateIds.has(item.id) && (isReturning(item) || notOver(item)),
      )
      .map((item) => ({ item, listId: 'WATCHED' as const })),
  ];
};

/**
 * TMDB air dates are dates in the network's local time zone, stored as
 * midnight UTC. An episode dated D can come out as late as the early hours of
 * D+1 UTC, so only trust "aired before you watched" with this much margin.
 */
const AIR_DATE_MARGIN_MS = 2 * 24 * 60 * 60 * 1000;

type AirDates = Readonly<{
  lastEpisodeToAir?: Readonly<{ airDate: string }> | null;
  nextEpisodeToAir?: Readonly<{ airDate: string }> | null;
}>;

/**
 * If the last aired episode is older than the user's latest dated watch of a
 * regular episode, nothing new aired since and the series is still fully
 * watched, so the count can be skipped. Not the caught-up item's `createdAt`:
 * a special or an "I don't remember" mark (dated when it was marked) can be
 * newer than an episode the user hasn't seen. A show finished through skips
 * of later episodes is planned again each night (its skips count there) and
 * stays.
 */
const hasNothingAiredSince = (tvSeries: AirDates, watchedAt: number | null) => {
  const airDate = tvSeries.lastEpisodeToAir?.airDate;
  if (!airDate || !watchedAt) {
    return false;
  }
  const airedAt = new Date(airDate).getTime();
  return !Number.isNaN(airedAt) && airedAt + AIR_DATE_MARGIN_MS <= watchedAt;
};

/**
 * Whether tonight plans a caught-up show again (its aired episodes
 * counted): always on the weekly full check; otherwise only when it may
 * move: nothing new aired since its last dated regular watch keeps it
 * caught up, and whether the series is over can still move it between the
 * caught-up lists.
 */
export const needsCount = ({
  isFullCheck,
  listId,
  tvSeries,
  watched,
}: Readonly<{
  isFullCheck: boolean;
  listId: CaughtUpList;
  tvSeries: AirDates & Parameters<typeof isOver>[0];
  /** The show's watched items */
  watched: Parameters<typeof lastWatchOf>[0];
}>) =>
  isFullCheck ||
  !staysIn(
    listId,
    placedListOf({ over: isOver(tvSeries), state: 'watched' }),
  ) ||
  !hasNothingAiredSince(tvSeries, lastWatchOf(watched)?.watchedAt ?? null);

/**
 * A caught-up show's place after a move: a new episode is a reason to
 * surface it (placed now, in In progress); a move between the caught-up
 * lists keeps its place (its last watch)
 */
export const placeAfterMove = (
  to: PlacedList | null,
  createdAt: number | undefined,
  now: number,
) => (to === 'IN_PROGRESS' ? now : createdAt);

/** How far ahead a next episode puts a caught-up show in Resuming soon */
const RESUMING_SOON_MS = 14 * 24 * 60 * 60 * 1000;

/** New episodes air within two weeks */
export const isResumingSoon = (tvSeries: AirDates, now: number) =>
  Boolean(
    tvSeries.nextEpisodeToAir &&
      new Date(tvSeries.nextEpisodeToAir.airDate) <=
        new Date(now + RESUMING_SOON_MS),
  );

/**
 * The shows the reconcile plans again, by the rule each meets (a show can
 * meet several):
 *
 * - `listedWrong`: listed with nothing regular watched (an unmark or Undo
 *   the stream missed), or in more than one list: no route lets a user put
 *   a show there;
 * - `listedPrefsChanged`: listed, with prefs changed lately (a skip or
 *   unskip whose own placement failed). An unlisted one is left alone:
 *   placing it would undo a removal from In progress by hand;
 * - `unlisted`: watched, in no list, newest watch at or after
 *   `recentSince` (a dropped batch). Older, it was healed already or
 *   removed from In progress by hand, which leaves exactly this state; a
 *   show on the watchlist is left alone too. The caller drops the ones
 *   paused or hidden.
 */
export const reconcileCandidates = ({
  placed,
  prefsChanged,
  recentSince,
  watchedBySeries,
  watchlist,
}: Readonly<{
  placed: PlacedLists;
  watchlist: ReadonlySet<number>;
  watchedBySeries: WatchedBySeries;
  /** Shows whose prefs changed lately */
  prefsChanged: Iterable<number>;
  recentSince: number;
}>) => {
  const listed = new Set(
    PLACED_LISTS.flatMap((listId) => [...placed[listId].keys()]),
  );
  return {
    listedPrefsChanged: [...prefsChanged].filter((seriesId) =>
      listed.has(seriesId),
    ),
    listedWrong: [...listed].filter(
      (seriesId) =>
        !(watchedBySeries.get(seriesId)?.regular ?? 0) ||
        listsOf(placed, seriesId).length > 1,
    ),
    unlisted: [...watchedBySeries]
      .filter(
        ([seriesId, { lastWatchedAt, regular }]) =>
          regular > 0 &&
          !listed.has(seriesId) &&
          !watchlist.has(seriesId) &&
          lastWatchedAt >= recentSince,
      )
      .map(([seriesId]) => seriesId),
  };
};

/**
 * Whether applying a reconcile plan changes the lists as read: a show
 * already where it belongs (`staysIn`) is not written again (its place in
 * the list is kept), and a plan that can't place it (`cannotPlace`) changes
 * nothing.
 */
export const changesLists = (
  plan: Plan,
  current: ReadonlyArray<PlacedList>,
) => {
  if (cannotPlace(plan)) {
    return false;
  }
  const to = placedListOf(plan);
  const [only, ...more] = current;
  if (only === undefined) {
    return to !== null;
  }
  return more.length > 0 || !staysIn(only, to);
};
