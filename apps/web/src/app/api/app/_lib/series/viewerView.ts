import 'server-only';

import type { SeriesDetails, SeriesStatus } from '@tvseri.es/schemas';

import type { ViewerContext } from '@/auth/viewerContext';
import { withParkedWatchlist } from '@/lib/marking/progress';
import { seedFactsOf } from '@/lib/marking/seasonInfo';
import { readSeriesSeed } from '@/lib/marking/server/seed';
import { seedToBase } from '@/lib/marking/state';
import type { SeriesBase } from '@/lib/marking/types';

import { AppNotFound } from '../appRoute';

/**
 * The viewer's marks on the series exactly as the page's store holds them
 * before any change (`seedToBase`, then `applyPending`'s parked watchlist):
 * the one seed read (`readSeriesSeed`), whose failure throws, so the app
 * gets a failed read (502) and keeps its last answer, never a fake zero.
 */
export async function viewerViewOf(
  viewer: ViewerContext,
  series: SeriesDetails,
  statusRead?: Promise<SeriesStatus>,
): Promise<SeriesBase> {
  const seed = await readSeriesSeed(viewer, series.id, series, statusRead);
  if (!seed) {
    throw new AppNotFound();
  }
  return withParkedWatchlist(seedToBase(seed));
}

/**
 * The marks a season or an episode is drawn with: the viewer's, or signed
 * out the series' seasons and no marks (the page's signed-out seed,
 * `seedFor`), so the answer is the same for everyone
 */
export const marksOf = (
  viewer: ViewerContext | null,
  series: SeriesDetails,
): Promise<SeriesBase> =>
  viewer
    ? viewerViewOf(viewer, series)
    : Promise.resolve(
        seedToBase({ ...seedFactsOf(series), seriesId: series.id }),
      );
