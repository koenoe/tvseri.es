import { isOver } from '@tvseri.es/utils';
import { readShow } from '@/lib/catalogue';
import { getSeriesPrefs } from '@/lib/db/prefs';
import {
  getSeriesWatchSummary,
  type SeriesWatchSummary,
} from '@/lib/db/watched';
import { getSeriesFacts, peekSeriesFacts } from '@/lib/seriesFacts';
import { logWarn } from '@/utils/logWarn';
import { within } from '@/utils/within';
import { fromFacts } from './plan';
import { decideListState } from './state';
import { listPlaceOf, type PlacementSeries, type Plan } from './writes';

type SyncInput = Readonly<{
  userId: string;
  seriesId: number;
  /**
   * Already fetched (the nightly job, a mark route; null: TMDB doesn't know
   * it); fetched when left out
   */
  tvSeries?: PlacementSeries | null;
  /** The show's watched items, already read consistently (the stream) */
  summary?: SeriesWatchSummary;
  /** The user's skips of the show, already read (the nightly job, in bulk) */
  skipped?: ReadonlyArray<string>;
}>;

/**
 * The show for placing it: TMDB (the container's copy), else, when TMDB
 * fails, the stored show facts (the same aired rule) so a TMDB outage
 * doesn't drop the sync. Throws only when neither has the show.
 * Null: TMDB doesn't know it.
 */
export const placementSeries = async (
  seriesId: number,
): Promise<PlacementSeries | null> => {
  try {
    return (await readShow(seriesId, 'placement')) ?? null;
  } catch (error) {
    const facts = (await getSeriesFacts([seriesId])).get(seriesId);
    if (!facts) {
      throw error;
    }
    logWarn(`TMDB failed for ${seriesId}: placed from its stored facts`, error);
    return fromFacts(facts);
  }
};

/**
 * The show for placing it inside a mark request, which must not wait on TMDB:
 * its stored facts, else the copy the season and show marks store, else
 * TMDB for at most `ms`. Undefined when none came in time: the stream places
 * the show seconds later. Null: TMDB doesn't know it.
 */
export const placementForMark = async (
  seriesId: number,
  ms: number,
): Promise<PlacementSeries | null | undefined> => {
  const facts = (await peekSeriesFacts([seriesId])).get(seriesId);
  if (facts) {
    return fromFacts(facts);
  }
  const stored = await readShow(seriesId, 'stored');
  if (stored) {
    return stored;
  }
  const lookup = readShow(seriesId, 'placement');
  // Its late outcome only fills the container's copy
  lookup.catch(() => undefined);
  const outcome = await within(lookup, ms);
  return outcome.timedOut ? undefined : (outcome.value ?? null);
};

/**
 * Every writer's plan for a show: its watched items, its skips (prefs) and
 * its aired episodes, through the one rule (`decideListState`).
 */
export const planSeriesLists = async ({
  userId,
  seriesId,
  skipped: knownSkips,
  summary,
  tvSeries: known,
}: SyncInput): Promise<Plan | null> => {
  // Independent reads: TMDB series and the show's watched items
  const [tvSeries, watched] = await Promise.all([
    known === undefined ? placementSeries(seriesId) : known,
    summary ?? getSeriesWatchSummary({ tvSeriesId: seriesId, userId }),
  ]);

  if (!tvSeries) {
    console.error(
      `[ERROR] No TV series found for ID "${seriesId}" | User: ${userId}`,
    );
    return null;
  }

  // Read last and consistently: the closer this read is to the write, the
  // less a skip made meanwhile is missed (a request's write is conditional on
  // the lists, which that skip's placement changes)
  const skipped =
    knownSkips ??
    (await getSeriesPrefs(userId, seriesId, { consistent: true })).skipped;
  // Without its seasons the aired episodes are unknown: no placement
  if (!tvSeries.seasons) {
    console.error(
      `[ERROR] No seasons for TV series "${seriesId}" | User: ${userId}`,
    );
    return null;
  }
  const state = decideListState({
    seasons: tvSeries.seasons,
    skipped,
    watched: watched.regularCodes,
  });

  console.log(
    `[SYNC] ${tvSeries.title} | User: ${userId} | ${watched.regularCount} watched, ${skipped.length} skipped, ${tvSeries.numberOfAiredEpisodes} aired | ${state}`,
  );

  return {
    lastWatchedAt: listPlaceOf(watched.items),
    over: isOver(tvSeries),
    regularCount: watched.regularCount,
    state,
    tvSeries,
  };
};
