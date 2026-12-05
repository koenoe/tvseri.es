import type { ReadEntry } from '@/lib/db/list';
import { getAllListItems, getListPlacements } from '@/lib/db/list';
import { getSeriesPrefsChangedSince, getSeriesPrefsMany } from '@/lib/db/prefs';
import { TMDB_CONCURRENCY } from '@/lib/upstream/budget';
import { createLimiter } from '@/utils/limit';
import { applyPlanIfUnchanged } from '../apply';
import type { ChangeBudget } from '../budget';
import { planSeriesLists } from '../io';
import { PLACED_LISTS, type PlacedList } from '../writes';
import { changesLists, type WatchedBySeries } from './rules';

/**
 * A stream batch dropped after its retries is from a recent mark (the
 * subscriber retries for minutes, not days): only shows watched this
 * recently are put back in a list when they're in none.
 */
const DROPPED_BATCH_WINDOW_MS = 48 * 60 * 60 * 1000;

/**
 * Prefs changed this recently are planned again: a night and a missed one
 * (the job runs nightly; planning a show twice writes nothing the second
 * time)
 */
const PREFS_CHANGED_WINDOW_MS = 48 * 60 * 60 * 1000;

/**
 * The placed lists with each show's `createdAt`: In progress and Finished
 * from one base-table Query of the user's list items, Up to date from its
 * list
 */
const readPlacedLists = async (
  userId: string,
): Promise<
  Readonly<{
    placed: Readonly<
      Record<PlacedList, ReadonlyMap<number, number | undefined>>
    >;
    watchlist: ReadonlySet<number>;
  }>
> => {
  const [placements, upToDate] = await Promise.all([
    getListPlacements(userId),
    getAllListItems({ listId: 'UP_TO_DATE', userId }),
  ]);
  return {
    placed: {
      IN_PROGRESS: placements.IN_PROGRESS,
      UP_TO_DATE: new Map(upToDate.map((item) => [item.id, item.createdAt])),
      WATCHED: placements.WATCHED,
    },
    watchlist: new Set(placements.WATCHLIST.keys()),
  };
};

/**
 * Heals what the stream missed (a batch dropped after its retries, an event
 * lost while the subscriber was down): compares the user's watched shows with
 * their In progress, Up to date and Finished lists, without TMDB, and
 * re-syncs only the shows where they disagree, with the stream's rules:
 *
 * - in a list, no regular episode watched
 * - in more than one list
 * - regular episodes watched, in no list, only when the newest watch is
 *   under 48 hours old, the show isn't on the watchlist and isn't paused or
 *   hidden (a hand removal from In progress looks the same, and is never
 *   undone)
 *
 * A plan that changes nothing (TMDB doesn't know the show, or lists nothing
 * aired, or the show is already where it belongs: `staysIn`) is skipped
 * without claiming a slot of the cap. Shows whose lists agree with their
 * watched items are never written, nor are the shows the caught-up check
 * just moved: the list read is eventually consistent and could still show
 * them in two lists.
 */
export const reconcileUserLists = async (
  userId: string,
  {
    budget,
    justMoved,
    watchedBySeries,
  }: Readonly<{
    budget: ChangeBudget;
    justMoved: ReadonlySet<number>;
    watchedBySeries: WatchedBySeries;
  }>,
) => {
  // The lists before the plans' watched reads, so a write conditional on
  // them can't apply a plan made from older data than they show. The
  // job's read of every watched item may be older than them: it only picks
  // the shows to plan, each plan reads its show's items again
  const [{ placed, watchlist }, prefsChanged] = await Promise.all([
    readPlacedLists(userId),
    getSeriesPrefsChangedSince(userId, Date.now() - PREFS_CHANGED_WINDOW_MS),
  ]);
  const listsOf = (seriesId: number) =>
    PLACED_LISTS.filter((listId) => placed[listId].has(seriesId));
  const listed = new Set(
    PLACED_LISTS.flatMap((listId) => [...placed[listId].keys()]),
  );
  const recentSince = Date.now() - DROPPED_BATCH_WINDOW_MS;

  const disagree = new Set<number>();
  // Listed with nothing regular watched (an unmark or Undo the stream
  // missed), or in more than one list: no route lets a user put a show there
  for (const seriesId of listed) {
    if (
      !(watchedBySeries.get(seriesId)?.regular ?? 0) ||
      listsOf(seriesId).length > 1
    ) {
      disagree.add(seriesId);
    }
  }
  const listedDisagreeing = [...disagree];
  // Listed, with prefs changed lately: a skip or unskip whose own placement
  // failed. An unlisted one is left alone: placing it would undo a removal
  // from In progress by hand
  for (const seriesId of prefsChanged.keys()) {
    if (listed.has(seriesId)) {
      disagree.add(seriesId);
    }
  }
  // Watched, in no list: only a recent mark (a dropped batch). Older, it
  // was healed already or removed from In progress by hand, which leaves
  // exactly this state; a show on the watchlist is left alone too
  const unlisted = [...watchedBySeries]
    .filter(
      ([seriesId, { lastWatchedAt, regular }]) =>
        regular > 0 &&
        !listed.has(seriesId) &&
        !watchlist.has(seriesId) &&
        lastWatchedAt >= recentSince,
    )
    .map(([seriesId]) => seriesId);
  // ...and never a show the user paused or hid. The same read gives every
  // show to plan its skips
  const toRead = [...listedDisagreeing, ...unlisted];
  const prefs =
    toRead.length > 0
      ? await getSeriesPrefsMany(userId, toRead, { consistent: true })
      : null;
  for (const seriesId of unlisted) {
    if (!prefs?.get(seriesId)?.paused) {
      disagree.add(seriesId);
    }
  }

  const limit = createLimiter(TMDB_CONCURRENCY);
  await Promise.all(
    [...disagree]
      .filter((seriesId) => !justMoved.has(seriesId))
      .map((seriesId) =>
        limit(async () => {
          // Plan first: only a real change claims a slot of the cap
          const plan = await planSeriesLists({
            seriesId,
            skipped:
              (prefs?.get(seriesId) ?? prefsChanged.get(seriesId))?.skipped ??
              [],
            userId,
          });
          if (!plan || !changesLists(plan, listsOf(seriesId))) {
            return;
          }
          if (!budget.take(userId)) {
            return;
          }
          const readEntry = (listId: PlacedList): ReadEntry =>
            placed[listId].has(seriesId)
              ? { createdAt: placed[listId].get(seriesId) }
              : null;
          const changed = await applyPlanIfUnchanged(userId, plan, {
            IN_PROGRESS: readEntry('IN_PROGRESS'),
            UP_TO_DATE: readEntry('UP_TO_DATE'),
            WATCHED: readEntry('WATCHED'),
          });
          if (!changed) {
            // A mark changed the lists meanwhile: the stream's sync stands
            budget.refund(userId);
            return;
          }
          console.log(`[RECONCILE] | ${userId} | ${seriesId} | ${plan.state}`);
        }),
      ),
  );
};
