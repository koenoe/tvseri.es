import type { Season, TvSeries } from '@tvseri.es/schemas';
import { isOver } from '@tvseri.es/utils';

import { seasonsWithSpecials, startedFlag } from '@/lib/series/seasons';

import type { SeasonInfo, SeriesSeed } from './types';

/**
 * The store's season summary from `GET /series/:id` (no episodes), specials
 * (season 0) last. A placeholder season stays, flagged, out of every total.
 */
export function toSeasonInfo(
  series: Pick<TvSeries, 'seasons' | 'specials'>,
): ReadonlyArray<SeasonInfo> {
  return seasonsWithSpecials(series).map(seasonInfoOf);
}

export const seasonInfoOf = (season: Season): SeasonInfo => ({
  airedEpisodeCount: season.numberOfAiredEpisodes ?? 0,
  episodeCount: season.numberOfEpisodes ?? season.episodes.length,
  ...(season.episodeNumbers && { episodeNumbers: season.episodeNumbers }),
  ...(season.firstEpisodeNumber === undefined
    ? {}
    : { firstEpisodeNumber: season.firstEpisodeNumber }),
  ...(season.placeholder && { placeholder: true as const }),
  seasonNumber: season.seasonNumber,
  ...startedFlag(season),
});

/**
 * What every seed carries from the series itself: its seasons and whether
 * more episodes are coming (`isOver`, the API's states read it the same way)
 */
export const seedFactsOf = (
  series: Pick<
    TvSeries,
    'nextEpisodeToAir' | 'seasons' | 'specials' | 'status'
  >,
): Pick<SeriesSeed, 'over' | 'seasons'> => ({
  over: isOver(series),
  seasons: toSeasonInfo(series),
});
