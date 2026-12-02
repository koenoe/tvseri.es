import type {
  SeriesFacts,
  SeriesFactsEpisode,
  TmdbTvSeries,
} from '@tvseri.es/schemas';
import { firstEpisodeNumbers } from '@tvseri.es/utils';

type TmdbEpisode = Readonly<{
  air_date?: string | null;
  episode_number: number;
  runtime?: number | null;
  season_number: number;
}>;

export const toEpisode = (
  episode: TmdbEpisode | null | undefined,
): SeriesFactsEpisode | null =>
  episode?.air_date !== undefined && episode.season_number > 0
    ? {
        airDate: episode.air_date ?? '',
        episodeNumber: episode.episode_number,
        runtime: episode.runtime ?? null,
        seasonNumber: episode.season_number,
      }
    : null;

/**
 * A show's regular seasons with episodes, each with its first episode's
 * number where TMDB numbers on across seasons (absent means 1): the facts'
 * seasons, and the ones its runtimes are read by.
 */
export const regularSeasonsOf = (
  series: TmdbTvSeries,
): SeriesFacts['seasons'] => {
  const counted = (series.seasons ?? [])
    .filter((season) => season.season_number > 0 && season.episode_count > 0)
    .map((season) => ({
      airDate: season.air_date ?? '',
      episodeCount: season.episode_count,
      seasonNumber: season.season_number,
    }));
  const firstEpisodes = firstEpisodeNumbers(counted, {
    last: toEpisode(series.last_episode_to_air),
    next: toEpisode(series.next_episode_to_air),
  });
  return counted.map((season) => {
    const first = firstEpisodes[season.seasonNumber] ?? 1;
    return first === 1 ? season : { ...season, firstEpisodeNumber: first };
  });
};
