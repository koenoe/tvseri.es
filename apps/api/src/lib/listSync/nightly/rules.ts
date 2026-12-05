import type { TvSeries } from '@tvseri.es/schemas';

import type { ReadEntry } from '@/lib/db/list';
import type { getWatchedBySeries } from '@/lib/db/watched';
import { cannotPlace } from '../plan';
import { type PlacedList, type Plan, placedListOf } from '../writes';

/**
 * TMDB air dates are dates in the network's local time zone, stored as
 * midnight UTC. An episode dated D can come out as late as the early hours of
 * D+1 UTC, so only trust "aired before you watched" with this much margin.
 */
const AIR_DATE_MARGIN_MS = 2 * 24 * 60 * 60 * 1000;

/**
 * If the last aired episode is older than the user's latest dated watch of a
 * regular episode, nothing new aired since and the series is still fully
 * watched, so the count can be skipped. Not the caught-up item's `createdAt`:
 * a special or an "I don't remember" mark (dated when it was marked) can be
 * newer than an episode the user hasn't seen. A show finished through skips
 * of later episodes is planned again each night (its skips count there) and
 * stays.
 */
export const hasNothingAiredSince = (
  tvSeries: TvSeries,
  watchedAt: number | null,
) => {
  const airDate = tvSeries.lastEpisodeToAir?.airDate;
  if (!airDate || !watchedAt) {
    return false;
  }
  const airedAt = new Date(airDate).getTime();
  return !Number.isNaN(airedAt) && airedAt + AIR_DATE_MARGIN_MS <= watchedAt;
};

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

export type WatchedBySeries = Awaited<
  ReturnType<typeof getWatchedBySeries>
>['bySeries'];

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
