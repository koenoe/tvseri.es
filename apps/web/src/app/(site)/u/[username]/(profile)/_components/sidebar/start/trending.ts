import 'server-only';

import { cardOfSeries } from '@/lib/profile/cardOfSeries';
import type { StartCard } from '@/lib/profile/startCards';
import { popularDeck } from '@/lib/profile/startDeck';
import { loadTrending } from '../../../_data/trending';

/**
 * From the shared cached read. Empty during an outage: the block shows its
 * empty state until the API answers.
 */
export async function loadTrendingCards(): Promise<ReadonlyArray<StartCard>> {
  const shows = (await loadTrending()) ?? [];
  return popularDeck(shows).map((show) => cardOfSeries(show));
}
