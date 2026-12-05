import type { ListItem, SeriesFacts, SeriesPrefs } from '@tvseri.es/schemas';
import { isOver, lastWatchOf } from '@tvseri.es/utils';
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
  type CaughtUpList,
  type CaughtUpRead,
  hasNothingAiredSince,
  staysIn,
  type WatchedBySeries,
} from './rules';

/**
 * The caught-up shows the nightly job checks, with the list each was read
 * in: every Up to date show, and the Finished shows not over. Those are
 * Finished shows renewed since: their list item says Returning Series, or
 * their stored facts say the series is not over (`isOver`; TMDB calls a show
 * Canceled while its last episodes air). The facts are a read of the Cache table, no TMDB call; a show
 * without stored facts is judged by its item. A show in both lists is left
 * to the reconcile.
 */
const caughtUpShows = async (
  userId: string,
): Promise<
  ReadonlyArray<Readonly<{ item: ListItem; listId: CaughtUpList }>>
> => {
  const [upToDate, finished] = await Promise.all([
    getAllListItems({ listId: 'UP_TO_DATE', userId }),
    getAllListItems({ listId: 'WATCHED', userId }),
  ]);
  const isReturning = (item: ListItem) => item.status === 'Returning Series';
  const others = finished.filter((item) => !isReturning(item));
  const facts =
    others.length > 0
      ? await peekSeriesFacts(others.map((item) => item.id))
      : new Map<number, SeriesFacts>();
  const notOver = (item: ListItem) => {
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
        // Nothing new aired: still caught up, so only whether the series is
        // over can move it
        const stillCaughtUp = placedListOf({
          over: isOver(tvSeries),
          state: 'watched',
        });
        if (
          !isFullCheck &&
          staysIn(listId, stillCaughtUp) &&
          hasNothingAiredSince(
            tvSeries,
            lastWatchOf(watchedBySeries.get(item.id)?.items ?? [])?.watchedAt ??
              null,
          )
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
        // A new episode is a reason to surface the show: placed now. A move
        // between the caught-up lists keeps its place (its last watch). Read
        // in its list and in no other; a mark meanwhile changed that and the
        // write is skipped (no slot of the cap used)
        const changed = await applyPlanIfUnchanged(
          userId,
          plan,
          { ...NONE_READ, [listId]: caughtUp.read },
          to === 'IN_PROGRESS' ? Date.now() : item.createdAt,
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
