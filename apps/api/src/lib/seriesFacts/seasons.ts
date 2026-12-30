import type {
  SeriesFacts,
  SeriesFactsEpisode,
  TmdbTvSeries,
} from '@tvseri.es/schemas';
import { firstEpisodeNumbers } from '@tvseri.es/utils';

/**
 * TMDB's `episode_type` (`standard`, `finale`, `mid_season`): only the
 * breaks we show, anything else is standard
 */
export const episodeTypeOf = (type: unknown) => {
  return type === 'finale'
    ? ('finale' as const)
    : type === 'mid_season' || type === 'mid-season'
      ? ('mid-season' as const)
      : undefined;
};

export type SeasonListings = Readonly<Record<number, ReadonlyArray<number>>>;

type TmdbEpisode = Readonly<{
  air_date?: string | null;
  episode_number: number;
  episode_type?: unknown;
  runtime?: number | null;
  season_number: number;
}>;

export const toEpisode = (
  episode: TmdbEpisode | null | undefined,
): SeriesFactsEpisode | null => {
  if (episode?.air_date === undefined || episode.season_number <= 0) {
    return null;
  }
  const episodeType = episodeTypeOf(episode.episode_type);
  return {
    airDate: episode.air_date ?? '',
    episodeNumber: episode.episode_number,
    ...(episodeType && { episodeType }),
    runtime: episode.runtime ?? null,
    seasonNumber: episode.season_number,
  };
};

/**
 * The same numbering for facts and details. Keep the inferred start alone
 * when it describes the entire season, even for shows numbered on.
 */
export const regularSeasonsOf = (
  series: Partial<TmdbTvSeries>,
  listings?: SeasonListings,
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
    // A changed count invalidates an older listing (including a filled gap).
    const listed = listings?.[season.seasonNumber];
    const start = firstEpisodes[season.seasonNumber] ?? 1;
    const episodeNumbers =
      listed?.length === season.episodeCount &&
      listed.some((n, i) => n !== start + i)
        ? listed
        : undefined;
    const first = episodeNumbers?.[0] ?? start;
    return {
      ...season,
      ...(episodeNumbers && { episodeNumbers }),
      ...(first !== 1 && { firstEpisodeNumber: first }),
    };
  });
};
