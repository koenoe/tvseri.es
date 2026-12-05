import { getListEntries, type ReadEntry } from '@/lib/db/list';
import { runWithDeadline } from '@/lib/deadline';
import { logWarn } from '@/utils/logWarn';
import { within } from '@/utils/within';
import { type ReadPlacement, readPlacementOf } from './apply';
import { placementForMark } from './io';
import { type PlaceInput, placeShow, resyncShow } from './resync';
import type { ListState } from './state';
import { PLACED_LISTS, type PlacementSeries } from './writes';

/** How long a mark request waits on its own list sync at most */
export const MARK_SYNC_MS = 2500;
/** Shows a mark request places itself (a batch of more leaves the rest to the stream) */
const MARK_SYNC_SHOWS = 10;

/**
 * Places the shows a mark request just wrote, in that request (the lists the
 * user changed are current on the next screen). The same rules as the
 * stream's sync, written only if the placed lists are still as read
 * before the show's watched items were (a concurrent mark's sync is newer):
 * the stream stays the backstop and both together give the same lists.
 *
 * Bounded at MARK_SYNC_MS, and never waits on TMDB for a show it has stored
 * data of (`placementForMark`): the request answers by then whatever is
 * still running (DynamoDB writes, idempotent and conditional, may finish
 * on the next invocation). Never throws: anything it can't do is left to
 * the stream.
 */
export const syncListsForMark = (
  userId: string,
  seriesIds: ReadonlyArray<number>,
  known?: PlacementSeries,
) => syncInRequest(userId, seriesIds, { known, sync: resyncShow });

/**
 * Places a show after its prefs changed: its skips (a skip or unskip, an
 * Undo of an import putting skips back) or a paused answer that says the
 * series is being watched (a snooze, Back to watching, Watching again): one
 * taken out of In progress by hand is placed again.
 * Prefs are no watched items, so no stream follows. The same bound, rules
 * and conditional write as a mark; its summary is left alone (it counts
 * watches only). Never throws: what it can't do waits for the show's next
 * sync or the nightly job.
 */
export const syncListsForPrefs = (
  userId: string,
  seriesIds: ReadonlyArray<number>,
) => syncInRequest(userId, seriesIds, { sync: placeShow });

const syncInRequest = async (
  userId: string,
  seriesIds: ReadonlyArray<number>,
  {
    known,
    sync,
  }: Readonly<{
    known?: PlacementSeries;
    sync: (
      input: PlaceInput & Readonly<{ read: ReadPlacement }>,
    ) => Promise<ListState | null | undefined>;
  }>,
) => {
  const started = Date.now();
  const timeLeft = () => MARK_SYNC_MS - (Date.now() - started);
  const ids = [...new Set(seriesIds)].slice(0, MARK_SYNC_SHOWS);
  const work = runWithDeadline(MARK_SYNC_MS, () =>
    Promise.all(
      ids.map(async (seriesId) => {
        try {
          const entries = await getListEntries(
            userId,
            [seriesId],
            PLACED_LISTS,
          );
          // getListEntries reads a missing createdAt as 0
          const read = readPlacementOf((listId): ReadEntry => {
            const list = entries.get(listId);
            return list?.has(seriesId)
              ? { createdAt: list.get(seriesId) || undefined }
              : null;
          });
          const state = await sync({
            placement: async () =>
              known?.id === seriesId
                ? known
                : placementForMark(seriesId, timeLeft()),
            read,
            seriesId,
            userId,
          });
          if (state === undefined) {
            logWarn(`In-request placement of ${seriesId} left to the stream`, {
              message: 'no stored show and TMDB too slow',
            });
          }
        } catch (error) {
          logWarn(
            `In-request list sync of ${seriesId} left to the stream`,
            error,
          );
        }
      }),
    ),
  );
  // What is still running then goes on without holding the answer
  work.catch(() => undefined);
  const outcome = await within(work, MARK_SYNC_MS);
  if (outcome.timedOut) {
    logWarn('In-request list sync over its bound, answered', {
      message: `${ids.length} shows`,
    });
  }
};
