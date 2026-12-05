import {
  addToList,
  moveListItems,
  parkWatchlistItem,
  type ReadEntry,
  removeFromList,
  restoreParkedWatchlistItem,
} from '@/lib/db/list';
import { cannotPlace } from './plan';
import {
  type ListWrites,
  listWrites,
  type PlacedList,
  type Plan,
} from './writes';

/** The show's watchlist entry as the plan's writes say */
const writeWatchlist = (
  userId: string,
  id: number,
  watchlist: ListWrites['watchlist'],
) =>
  watchlist === 'park'
    ? parkWatchlistItem({ id, userId })
    : restoreParkedWatchlistItem({ id, userId });

/**
 * The stream's executor of `listWrites`: independent writes (its read of
 * the show's watched items is consistent and newest, so no condition; a
 * skip saved meanwhile is caught by `placeFromStream`).
 */
export const applyPlan = async (userId: string, plan: Plan) => {
  const id = plan.tvSeries.id;
  if (cannotPlace(plan)) {
    await parkWatchlistItem({ id, userId });
    return;
  }
  const { put, ...writes } = listWrites(plan);
  await Promise.all([
    ...(put
      ? [
          addToList({
            item: {
              createdAt: put.createdAt,
              id: put.id,
              posterPath: put.posterPath,
              slug: put.slug,
              status: put.status,
              title: put.title,
            },
            listId: put.listId,
            userId,
          }),
        ]
      : []),
    ...[...writes.remove, ...writes.alsoRemove].map((listId) =>
      removeFromList({ id, listId, userId }),
    ),
    writeWatchlist(userId, id, writes.watchlist),
  ]);
};

/** The placed lists as read before the show's watched items */
export type ReadPlacement = Readonly<Record<PlacedList, ReadEntry>>;

/** A show's placed lists as read, from its entry in each */
export const readPlacementOf = (
  entryIn: (listId: PlacedList) => ReadEntry,
): ReadPlacement => ({
  IN_PROGRESS: entryIn('IN_PROGRESS'),
  UP_TO_DATE: entryIn('UP_TO_DATE'),
  WATCHED: entryIn('WATCHED'),
});

/**
 * The conditional executor of `listWrites`, for the nightly job and the mark
 * request, which decided from reads that a mark at the same moment can
 * overtake: the list writes are one transaction that applies only if In
 * progress, Up to date and Finished are still as `read` found them
 * (the stream re-puts an item with a new `createdAt` on every sync). When
 * they changed, nothing is written (the stream's sync of that mark is the
 * truth) and it answers false. The watchlist follows only a made change.
 * A plan that can't place the show (`cannotPlace`) only parks its watchlist
 * entry and answers false.
 */
export const applyPlanIfUnchanged = async (
  userId: string,
  plan: Plan,
  read: ReadPlacement,
  placedAt?: number,
): Promise<boolean> => {
  const id = plan.tvSeries.id;
  if (cannotPlace(plan)) {
    await parkWatchlistItem({ id, userId });
    return false;
  }
  const writes = listWrites(plan, placedAt);
  const moved = await moveListItems({
    alsoRemove: writes.alsoRemove,
    id,
    put: writes.put && { ...writes.put, read: read[writes.put.listId] },
    remove: writes.remove.map((listId) => ({ listId, read: read[listId] })),
    userId,
  });
  if (moved) {
    await writeWatchlist(userId, id, writes.watchlist);
  }
  return moved;
};

/** A show read in none of the placed lists */
export const NONE_READ = readPlacementOf(() => null);
