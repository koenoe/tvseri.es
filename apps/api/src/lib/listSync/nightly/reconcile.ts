import type { SeriesFacts } from '@tvseri.es/schemas';
import { createLimiter } from '@tvseri.es/utils';
import { getAllListItems, getListPlacements } from '@/lib/db/list';
import { getSeriesPrefsChangedSince, getSeriesPrefsMany } from '@/lib/db/prefs';
import { TMDB_CONCURRENCY } from '@/lib/upstream/budget';
import { applyPlanIfUnchanged, readPlacementOf } from '../apply';
import type { ChangeBudget } from '../budget';
import { planSeriesLists } from '../io';
import { fromFacts } from '../plan';
import {
  changesLists,
  listsOf,
  type PlacedLists,
  reconcileCandidates,
  type WatchedBySeries,
} from './rules';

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
    placed: PlacedLists;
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
 * - in progress with a gap in the refreshed episode numbers
 * - in a list, prefs changed in the last 48 hours
 * - regular episodes watched, in no list, only when the newest watch is
 *   under 48 hours old, the show isn't on the watchlist and has no paused
 *   choice (kept, snoozed or stopped; a hand removal from In progress looks
 *   the same, and is never undone)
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
    facts,
    watchedBySeries,
  }: Readonly<{
    budget: ChangeBudget;
    justMoved: ReadonlySet<number>;
    facts: ReadonlyMap<number, SeriesFacts>;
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
  const { listedPrefsChanged, listedWrong, unlisted } = reconcileCandidates({
    placed,
    prefsChanged: prefsChanged.keys(),
    recentSince: Date.now() - DROPPED_BATCH_WINDOW_MS,
    watchedBySeries,
    watchlist,
  });
  // A gap learned after the last watch can leave a caught-up show in progress.
  const gaps = new Map(
    [...facts].filter(
      ([id, show]) =>
        placed.IN_PROGRESS.has(id) &&
        show.seasons.some((s) => s.episodeNumbers),
    ),
  );
  // The same read excludes paused unlisted shows and supplies skips.
  const toRead = [...new Set([...listedWrong, ...unlisted, ...gaps.keys()])];
  const prefs =
    toRead.length > 0
      ? await getSeriesPrefsMany(userId, toRead, { consistent: true })
      : null;
  const disagree = new Set([
    ...listedWrong,
    ...gaps.keys(),
    ...listedPrefsChanged,
    ...unlisted.filter((seriesId) => !prefs?.get(seriesId)?.paused),
  ]);

  const limit = createLimiter(TMDB_CONCURRENCY);
  await Promise.all(
    [...disagree]
      .filter((seriesId) => !justMoved.has(seriesId))
      .map((seriesId) =>
        limit(async () => {
          // Plan first: only a real change claims a slot of the cap
          const gap = gaps.get(seriesId);
          const plan = await planSeriesLists({
            ...(gap && { tvSeries: fromFacts(gap, Date.now()) }),
            seriesId,
            skipped:
              (prefs?.get(seriesId) ?? prefsChanged.get(seriesId))?.skipped ??
              [],
            userId,
          });
          if (!plan || !changesLists(plan, listsOf(placed, seriesId))) {
            return;
          }
          if (!budget.take(userId)) {
            return;
          }
          const changed = await applyPlanIfUnchanged(
            userId,
            plan,
            readPlacementOf((listId) =>
              placed[listId].has(seriesId)
                ? { createdAt: placed[listId].get(seriesId) }
                : null,
            ),
          );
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
