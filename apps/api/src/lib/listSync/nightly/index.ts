import { getListPlacements } from '@/lib/db/list';
import { getWatchedBySeries } from '@/lib/db/watched';
import {
  healWatchedCounters,
  readWatchedCounters,
} from '@/lib/profileCounters';
import { buildRollups } from '@/lib/rollups';
import { refreshSeriesFacts } from '@/lib/seriesFacts';
import { refreshWatchingNow } from '@/lib/watchingNow';
import type { ChangeBudget } from '../budget';
import { checkCaughtUpShows } from './caughtUp';
import { reconcileUserLists } from './reconcile';

/**
 * How long one user's facts refresh may start new reads: about 100 series at
 * the background budget's 5 a second. The queue's timeout leaves room for a
 * batch of five (infra/watchedStatus.ts).
 */
const FACTS_REFRESH_MS = 20_000;

/** The facts of every series their pages follow, read again for the day */
const refreshFollowedFacts = async (userId: string) => {
  const { IN_PROGRESS, UP_TO_DATE, WATCHLIST } =
    await getListPlacements(userId);
  await refreshSeriesFacts(
    [IN_PROGRESS, UP_TO_DATE, WATCHLIST].flatMap((list) => [...list.keys()]),
    Date.now() + FACTS_REFRESH_MS,
  );
};

/**
 * The nightly job for one user: one read of every watched item, the
 * caught-up check, then the reconcile (which reads the lists as the check
 * left them), then the counter heal and the per-show summaries from that
 * same read (no extra read). Every list change counts against `budget`;
 * what it refuses is left for a later night. Then the facts of the series
 * they follow are read again, and last, from those, what they are watching
 * now is worked out for the new day (`refreshWatchingNow`), so the day's
 * first Circle and follow-list views find it stored and as Up next has it.
 */
export const validateUserLists = async (
  input: Readonly<{
    userId: string;
    isFullCheck: boolean;
    budget: ChangeBudget;
  }>,
) => {
  const { budget, isFullCheck, userId } = input;
  // The counters as they are before the watched read: the heal replaces
  // only values no mark changed since
  const counters = await readWatchedCounters(userId);
  const asOf = Date.now();
  const { bySeries, totals } = await getWatchedBySeries(userId);
  const moved = await checkCaughtUpShows(userId, {
    budget,
    isFullCheck,
    watchedBySeries: bySeries,
  });
  await reconcileUserLists(userId, {
    budget,
    justMoved: moved,
    watchedBySeries: bySeries,
  });
  await healWatchedCounters(userId, counters, totals);
  // The per-show summaries: built the first night, repaired after
  await buildRollups(userId, bySeries, asOf);
  await refreshFollowedFacts(userId);
  await refreshWatchingNow(userId, Date.now());
};
