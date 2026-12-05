import type {
  LibraryOn,
  SeriesAfterWrite,
  SeriesFacts,
  WriteState,
} from '@tvseri.es/schemas';
import {
  isStopped,
  lastWatchOf,
  shelfCounts,
  shelvesOf,
  stoppedAtOf,
} from '@tvseri.es/utils';

import { EMPTY_PREFS } from '@/lib/db/prefs';
import { getSeriesWatchSummary } from '@/lib/db/watched';
import { readLibrary } from '@/lib/library';
import { analyzeShow, type ShowState } from '@/lib/overview/analyze';
import { buildUpNext } from '@/lib/overview/blocks';
import { peekSeriesFacts } from '@/lib/seriesFacts';
import { seriesViewerState } from '@/lib/seriesStates';
import { createLimiter } from '@/utils/limit';

/** Shows read at once after a batch write (one Query each) */
const SUMMARY_CONCURRENCY = 10;

const ON_NO_SHELF: LibraryOn = {
  favourite: false,
  finished: false,
  stopped: false,
  watching: false,
  watchlist: false,
};

/**
 * The viewer's state of the shows a write touched, as it is now: their
 * library (lists and prefs, the counts too) and watched items read
 * consistently, so the write just made counts (the stream-built summaries
 * lag it). Facts come from the store only (`peekSeriesFacts`): the write
 * function asks TMDB nothing more for this, and a show without stored facts
 * has no Up next and says so (`factsKnown`). Up next and the state follow
 * the profile's rules (`analyzeShow`, `buildUpNext`, `seriesViewerState`).
 */
export const readWriteState = async (
  userId: string,
  seriesIds: ReadonlyArray<number>,
  now: number,
): Promise<WriteState> => {
  const ids = [...new Set(seriesIds)];
  const limit = createLimiter(SUMMARY_CONCURRENCY);
  const [library, facts, watched] = await Promise.all([
    readLibrary(userId, { consistent: true }),
    peekSeriesFacts(ids),
    Promise.all(
      ids.map((id) =>
        limit(async () => {
          const summary = await getSeriesWatchSummary({
            tvSeriesId: id,
            userId,
          });
          return [id, summary.items] as const;
        }),
      ),
    ).then((entries) => new Map(entries)),
  ]);
  const entries = new Map(library.entries.map((entry) => [entry.id, entry]));

  const afterWrite = (id: number): SeriesAfterWrite => {
    const entry = entries.get(id);
    const prefs = library.prefs.get(id) ?? EMPTY_PREFS;
    const items = watched.get(id) ?? [];
    const inProgress = Boolean(entry && entry.activeAt !== null);
    const showFacts = facts.get(id);
    let show: ShowState | undefined;
    const stateOf = (known: SeriesFacts) => {
      show ??= analyzeShow({ facts: known, prefs, watched: items }, now);
      return show;
    };
    const seriesState = seriesViewerState({
      facts: showFacts,
      finished: Boolean(entry && entry.finishedAt !== null),
      inProgress,
      onWatchlist: Boolean(entry && entry.watchlistAt !== null),
      show: stateOf,
      upToDate: Boolean(entry && entry.upToDateAt !== null),
    });
    const upNext =
      inProgress && showFacts
        ? (buildUpNext([stateOf(showFacts)])[0] ?? null)
        : null;
    return {
      factsKnown: showFacts !== undefined,
      inProgress,
      library: entry ? shelvesOf(entry) : ON_NO_SHELF,
      seriesState,
      stop: {
        at: stoppedAtOf(prefs, lastWatchOf(items)),
        stopped: isStopped(prefs),
      },
      upNext,
    };
  };

  return {
    counts: shelfCounts(library.entries),
    series: Object.fromEntries(ids.map((id) => [String(id), afterWrite(id)])),
  };
};
