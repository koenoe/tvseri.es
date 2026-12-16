import 'server-only';

import { cardOfSeries } from '@/lib/profile/cardOfSeries';
import type { StartCard } from '@/lib/profile/startCards';
import { loadTrending } from '../../../_data/trending';

/** Enough for a full deck after Up next's three borrowed shows */
const MAX = 12;

/**
 * From the shared cached read. Empty during an outage: the block shows its
 * empty state until the API answers.
 */
export async function loadTrendingCards(): Promise<ReadonlyArray<StartCard>> {
  const shows = (await loadTrending()) ?? [];
  return shows
    .filter((show) => show.posterImage)
    .slice(0, MAX)
    .map((show) => cardOfSeries(show));
}
