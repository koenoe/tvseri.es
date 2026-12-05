import { getSeriesPrefs } from '@/lib/db/prefs';
import {
  getSeriesWatchSummary,
  type SeriesWatchSummary,
} from '@/lib/db/watched';
import { writeRollup } from '@/lib/rollups';
import { applyPlan, applyPlanIfUnchanged, type ReadPlacement } from './apply';
import { planSeriesLists } from './io';
import type { ListState } from './state';
import type { PlacementSeries } from './writes';

export type PlaceInput = Readonly<{
  userId: string;
  seriesId: number;
  placement?: () => Promise<PlacementSeries | null | undefined>;
  read?: ReadPlacement;
}>;

/**
 * The lists half of `resyncShow` in a request, alone for a skip (no watched
 * item changed): written only if the lists are still as `read`
 */
export const placeShow = async ({
  placement,
  read,
  seriesId,
  summary,
  userId,
}: PlaceInput &
  Readonly<{ read: ReadPlacement; summary?: SeriesWatchSummary }>): Promise<
  ListState | null | undefined
> => {
  const tvSeries = placement ? await placement() : undefined;
  if (placement && tvSeries === undefined) {
    return undefined;
  }
  const plan = await planSeriesLists({ seriesId, summary, tvSeries, userId });
  if (!plan) {
    return null;
  }
  await applyPlanIfUnchanged(userId, plan, read);
  return plan.state;
};

/**
 * The lists half of `resyncShow` for the stream, which writes
 * unconditionally. A skip saved between its read of the skips and its
 * writes would be overwritten by a plan without it (and the skip's own
 * placement may have lost to the stream's writes): it reads the skips again
 * after writing and, when they changed, places the show once more from
 * them. One more prefs read per sync.
 */
const placeFromStream = async (
  userId: string,
  seriesId: number,
  summary: SeriesWatchSummary,
): Promise<ListState | null> => {
  const readSkips = async () =>
    (await getSeriesPrefs(userId, seriesId, { consistent: true })).skipped;
  const skipped = await readSkips();
  const plan = await planSeriesLists({ seriesId, skipped, summary, userId });
  if (!plan) {
    return null;
  }
  await applyPlan(userId, plan);
  const skippedNow = await readSkips();
  if (skippedNow.join() === skipped.join()) {
    return plan.state;
  }
  const again = await planSeriesLists({
    seriesId,
    skipped: skippedNow,
    summary,
    tvSeries: plan.tvSeries,
    userId,
  });
  if (!again) {
    return plan.state;
  }
  await applyPlan(userId, again);
  return again.state;
};

/**
 * A show's watched items changed: rebuild its summary and place it in the
 * lists, from one consistent read of its items as they are now (not the
 * records of a batch), so the outcome doesn't depend on record order,
 * batching or redelivery. One rule for both callers:
 *
 * - the stream: `placement` left out (TMDB, else stored facts) and no
 *   `read`: unconditional writes, its read being the newest
 *   (`placeFromStream`, which re-checks the skips after writing);
 * - the mark request: the show from stored data (`placement`; undefined
 *   leaves the lists to the stream) and the lists as `read` before the
 *   items: written only if still so (a concurrent mark's sync is newer).
 *
 * The summary write and the placement are independent: one failing never
 * skips the other; a failure is thrown once both have settled (the stream
 * retries its batch). Returns the state applied, null when TMDB doesn't
 * know the show, undefined when the lists were left to the stream.
 *
 * The nightly job is the third writer of the same rule but works in bulk
 * (one read of every item, plans only for shows that disagree, summaries
 * built together): it shares `planSeriesLists`, `listWrites` and
 * `writeRollup` with this, not this function.
 */
export const resyncShow = async (
  input: PlaceInput,
): Promise<ListState | null | undefined> => {
  const { seriesId, userId } = input;
  const asOf = Date.now();
  const summary = await getSeriesWatchSummary({ tvSeriesId: seriesId, userId });
  const [rollup, lists] = await Promise.allSettled([
    writeRollup(userId, seriesId, summary.items, asOf),
    input.read
      ? placeShow({ ...input, read: input.read, summary })
      : placeFromStream(userId, seriesId, summary),
  ]);
  if (rollup.status === 'rejected') {
    throw rollup.reason;
  }
  if (lists.status === 'rejected') {
    throw lists.reason;
  }
  return lists.value;
};
