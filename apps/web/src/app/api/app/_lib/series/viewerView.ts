import 'server-only';

import type { SeriesDetails } from '@tvseri.es/schemas';

import type { ViewerContext } from '@/auth/viewerContext';
import { withParkedWatchlist } from '@/lib/marking/progress';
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
): Promise<SeriesBase> {
  const seed = await readSeriesSeed(viewer, series.id, series);
  if (!seed) {
    throw new AppNotFound();
  }
  return withParkedWatchlist(seedToBase(seed));
}
