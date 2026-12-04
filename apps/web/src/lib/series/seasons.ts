import type { Season, TvSeries } from '@tvseri.es/schemas';

/**
 * A show's seasons as its page and the marking core use them: the regular
 * seasons, then the specials (season 0), which the API serves beside them
 * (`TvSeries.specials`) so its regular-only sums don't move. Progress, Next
 * up, time left and Finished skip season 0 on their own.
 */
export const seasonsWithSpecials = (
  series: Pick<TvSeries, 'seasons' | 'specials'>,
): ReadonlyArray<Season> =>
  series.specials
    ? [...(series.seasons ?? []), series.specials]
    : (series.seasons ?? []);

/**
 * Has this season started: an episode aired, or its own air date has passed
 * (the API's aired count can miss one when TMDB's last episode is a special)
 */
export const isStartedSeason = (
  season: Pick<Season, 'hasAired' | 'numberOfAiredEpisodes'>,
): boolean => (season.numberOfAiredEpisodes ?? 0) > 0 || season.hasAired;

/**
 * A season view's `started` flag: only where its aired count of 0 can't say
 * so itself, so the payload stays as it was for every other season
 */
export const startedFlag = (
  season: Pick<Season, 'hasAired' | 'numberOfAiredEpisodes'>,
): Readonly<{ started?: true }> =>
  (season.numberOfAiredEpisodes ?? 0) === 0 && isStartedSeason(season)
    ? { started: true }
    : {};
