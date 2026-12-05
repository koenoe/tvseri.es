import type { SeriesFacts, SeriesPrefs } from '@tvseri.es/schemas';
import { readShow } from '@/lib/catalogue';
import { getAllListItems } from '@/lib/db/list';
import { getSeriesPrefsMany } from '@/lib/db/prefs';
import { peekSeriesFacts } from '@/lib/seriesFacts';
import { TMDB_CONCURRENCY } from '@/lib/upstream/budget';
import { createLimiter } from '@/utils/limit';
import { applyPlanIfUnchanged, NONE_READ } from '../apply';
import type { ChangeBudget } from '../budget';
import { planSeriesLists } from '../io';
import { placedListOf } from '../writes';
import { createResumingSoon } from './resumingSoon';
import {
  type CaughtUpRead,
  caughtUpShowsOf,
  isReturning,
  needsCount,
  placeAfterMove,
  staysIn,
  type WatchedBySeries,
} from './rules';

/**
 * The caught-up shows the nightly job checks (`caughtUpShowsOf`). The facts
 * are a read of the Cache table, no TMDB call, made only for the Finished
 * shows whose item doesn't already say they're returning.
 */
const caughtUpShows = async (userId: string) => {
  const [upToDate, finished] = await Promise.all([
    getAllListItems({ listId: 'UP_TO_DATE', userId }),
    getAllListItems({ listId: 'WATCHED', userId }),
  ]);
  const others = finished.filter((item) => !isReturning(item));
  const facts =
    others.length > 0
      ? await peekSeriesFacts(others.map((item) => item.id))
      : new Map<number, SeriesFacts>();
  return caughtUpShowsOf({ facts, finished, upToDate });
};

/**
 * The caught-up shows, against what aired since and whether the series is
 * over: still caught up (maybe resuming soon), a new episode aired (to In
 * progress, surfaced now), Up to date and over (to Finished, its place
 * kept), or in Finished with the series still running (to Up to date, its
 * place kept: a renewal). Unless it's the weekly full check, a show with
 * nothing aired since its last dated regular watch is not counted. TMDB
 * listing nothing aired leaves the show as it is. Returns the shows it
 * moved.
 */
export const checkCaughtUpShows = async (
  userId: string,
  {
    budget,
    isFullCheck,
    watchedBySeries,
  }: Readonly<{
    budget: ChangeBudget;
    isFullCheck: boolean;
    watchedBySeries: WatchedBySeries;
  }>,
): Promise<ReadonlySet<number>> => {
  const moved = new Set<number>();
  const shows = await caughtUpShows(userId);
  if (shows.length === 0) {
    return moved;
  }

  const limit = createLimiter(TMDB_CONCURRENCY);
  const syncResumingSoon = createResumingSoon(userId);
  // The shows' skips in one read, made once a show needs a plan
  let prefs: Promise<ReadonlyMap<number, SeriesPrefs>> | undefined;
  const skippedOf = async (seriesId: number) => {
    prefs ??= getSeriesPrefsMany(
      userId,
      shows.map(({ item }) => item.id),
      { consistent: true },
    );
    return (await prefs).get(seriesId)?.skipped ?? [];
  };

  await Promise.all(
    shows.map(({ item, listId }) =>
      limit(async () => {
        const tvSeries = await readShow(item.id, 'placement');
        if (!tvSeries) {
          console.warn(
            `[SKIP] | ${userId} | No TV series found for ID "${item.id}"`,
          );
          return;
        }

        // The item as read: every write below is conditional on it
        const caughtUp: CaughtUpRead = {
          listId,
          read: { createdAt: item.createdAt },
        };
        if (
          !needsCount({
            isFullCheck,
            listId,
            tvSeries,
            watched: watchedBySeries.get(item.id)?.items ?? [],
          })
        ) {
          await syncResumingSoon(tvSeries, caughtUp);
          return;
        }

        const plan = await planSeriesLists({
          seriesId: item.id,
          skipped: await skippedOf(item.id),
          tvSeries,
          userId,
        });
        if (!plan || tvSeries.numberOfAiredEpisodes <= 0) {
          return;
        }
        const to = placedListOf(plan);
        if (staysIn(listId, to)) {
          await syncResumingSoon(tvSeries, caughtUp);
          return;
        }

        if (!budget.take(userId)) {
          return;
        }
        // Read in its list and in no other; a mark meanwhile changed that
        // and the write is skipped (no slot of the cap used)
        const changed = await applyPlanIfUnchanged(
          userId,
          plan,
          { ...NONE_READ, [listId]: caughtUp.read },
          placeAfterMove(to, item.createdAt, Date.now()),
        );
        if (!changed) {
          budget.refund(userId);
          return;
        }
        console.log(
          `[UPDATE] | ${userId} | ${tvSeries.title} | ${listId} -> ${to ?? 'none'} | ${plan.regularCount}/${tvSeries.numberOfAiredEpisodes}`,
        );
        moved.add(item.id);
      }),
    ),
  );
  return moved;
};
