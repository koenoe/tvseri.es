import type { Episode, Season, TvSeries } from '@tvseri.es/schemas';
import { isPlaceholderSeason } from '@tvseri.es/utils';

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
 * Is this season of the show a placeholder (`isPlaceholderSeason`): nothing
 * aired and no date, its own, a loaded episode's or TMDB's next episode's.
 */
export const isPlaceholderIn =
  (
    series: Readonly<{
      nextEpisodeToAir?: Pick<Episode, 'airDate' | 'seasonNumber'> | null;
    }>,
  ) =>
  (
    season: Pick<Season, 'airDate' | 'numberOfAiredEpisodes' | 'seasonNumber'> &
      Partial<Pick<Season, 'episodes'>>,
  ): boolean =>
    isPlaceholderSeason({
      airDate: season.airDate,
      aired: season.numberOfAiredEpisodes ?? 0,
      hasDatedEpisode:
        // a list-shaped read carries no episodes
        season.episodes?.some((episode) => Boolean(episode.airDate)) === true ||
        (Boolean(series.nextEpisodeToAir?.airDate) &&
          series.nextEpisodeToAir?.seasonNumber === season.seasonNumber),
      seasonNumber: season.seasonNumber,
    });
