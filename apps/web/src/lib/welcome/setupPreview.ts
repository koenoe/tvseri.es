import 'server-only';

import type { SetupPart } from '@tvseri.es/schemas';

import { isUnavailable } from '@/lib/cache/unavailable';
import { loadTopRatedShows } from '@/lib/series/topRated';
import { loadTrendingShows } from '@/lib/series/trending';

const PREVIEW_POSTER_COUNT = 3;

/**
 * Up to three real cached poster URLs for Finish setting up's preview stage
 * (`watching` reads cached trending, `watched` cached top-rated; other steps
 * draw brand tiles or the handle pill and need none). Quiet on outage.
 */
export async function loadSetupPosters(
  next: SetupPart,
): Promise<ReadonlyArray<string>> {
  if (next !== 'watching' && next !== 'watched') {
    return [];
  }
  const shows =
    next === 'watching'
      ? await loadTrendingShows().catch(() => null)
      : await loadTopRatedShows().catch(() => null);
  if (!shows || isUnavailable(shows) || !Array.isArray(shows)) {
    return [];
  }
  const posters: string[] = [];
  for (const show of shows) {
    if (show.posterImage) {
      posters.push(show.posterImage);
      if (posters.length === PREVIEW_POSTER_COUNT) {
        break;
      }
    }
  }
  return posters;
}
