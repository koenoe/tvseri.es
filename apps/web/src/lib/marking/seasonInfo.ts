import type { TvSeries } from '@tvseri.es/schemas';

import {
  isPlaceholderIn,
  seasonsWithSpecials,
  startedFlag,
} from '@/lib/series/seasons';

import type { SeasonInfo } from './types';

/**
 * The store's season summary from `GET /series/:id` (no episodes), specials
 * (season 0) last. A placeholder season stays, flagged, out of every total.
 */
export function toSeasonInfo(
  series: Pick<TvSeries, 'nextEpisodeToAir' | 'seasons' | 'specials'>,
): ReadonlyArray<SeasonInfo> {
  const isPlaceholder = isPlaceholderIn(series);
  return seasonsWithSpecials(series).map((season) => ({
    airedEpisodeCount: season.numberOfAiredEpisodes ?? 0,
    episodeCount: season.numberOfEpisodes ?? season.episodes.length,
    ...(season.firstEpisodeNumber === undefined
      ? {}
      : { firstEpisodeNumber: season.firstEpisodeNumber }),
    ...(isPlaceholder(season) && { placeholder: true as const }),
    seasonNumber: season.seasonNumber,
    ...startedFlag(season),
  }));
}
