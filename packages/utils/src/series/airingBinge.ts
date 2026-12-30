import type { AiringBinge, Episode } from '@tvseri.es/schemas';

import { allOutOf, previousSeasonCount } from './aired';
import { bingeDayOf } from './bingeDay';
import { isOver } from './status';

/** An episode TMDB names as the show's last or next (`TvSeries`) */
type BingeEpisode = Pick<
  Episode,
  'airDate' | 'episodeNumber' | 'seasonNumber'
> &
  Partial<Pick<Episode, 'episodeType'>>;

/** A show as the series answer has it (`TvSeries`), placeholders flagged */
export type BingeSeries = Readonly<{
  status: string;
  lastEpisodeToAir?: BingeEpisode | null;
  nextEpisodeToAir?: BingeEpisode | null;
  seasons?: ReadonlyArray<
    Readonly<{
      seasonNumber: number;
      airDate: string;
      numberOfEpisodes?: number;
      numberOfAiredEpisodes?: number;
      episodeNumbers?: ReadonlyArray<number>;
      firstEpisodeNumber?: number;
      placeholder?: true;
    }>
  >;
}>;

/**
 * The season airing (or announced next), whose episodes the binge day
 * reads; null when the show is over (`isOver`: nothing to wait for, so no
 * season read) or doesn't list that season
 */
export const airingSeasonOf = (series: BingeSeries): number | null => {
  const season = isOver(series)
    ? null
    : (series.nextEpisodeToAir?.seasonNumber ??
      series.lastEpisodeToAir?.seasonNumber ??
      null);
  return series.seasons?.some((listed) => listed.seasonNumber === season)
    ? season
    : null;
};

/** The rule's day: ISO air dates by their UTC day */
const dayOf = (episode: BingeEpisode | null | undefined) =>
  episode ? { ...episode, airDate: episode.airDate.slice(0, 10) } : null;

/**
 * The airing season's binge day (`bingeDayOf`), from its episodes, while
 * there is a wait to choose: not for a season out at once, daily or over 26
 * episodes, nor once it is all out (`allOutOf`, from the aired counts the
 * series answer carries) or the show is over
 */
export function airingBingeOf(
  series: BingeSeries,
  episodes: ReadonlyArray<
    Pick<Episode, 'airDate' | 'episodeNumber'> &
      Partial<Pick<Episode, 'episodeType'>>
  >,
  now: number,
): AiringBinge | null {
  const seasonNumber = airingSeasonOf(series);
  const season = series.seasons?.find(
    (candidate) => candidate.seasonNumber === seasonNumber,
  );
  if (seasonNumber === null || !season) {
    return null;
  }
  const previousCount = previousSeasonCount(
    (series.seasons ?? []).map((candidate) => ({
      episodeCount: candidate.numberOfEpisodes ?? 0,
      placeholder: candidate.placeholder === true,
      seasonNumber: candidate.seasonNumber,
    })),
    seasonNumber,
  );
  const binge = bingeDayOf(
    episodes.map((episode) => ({
      airDate: episode.airDate.slice(0, 10),
      episodeNumber: episode.episodeNumber,
      ...(episode.episodeType && { episodeType: episode.episodeType }),
    })),
    { previousCount, status: series.status },
  );
  const allOut = allOutOf(
    {
      airDate: season.airDate.slice(0, 10),
      airedCount: season.numberOfAiredEpisodes ?? 0,
      episodeCount: season.numberOfEpisodes ?? episodes.length,
      episodeNumbers: season.episodeNumbers,
      firstEpisodeNumber: season.firstEpisodeNumber,
      last: dayOf(series.lastEpisodeToAir),
      next: dayOf(series.nextEpisodeToAir),
      previousCount,
      seasonNumber,
      status: series.status,
    },
    now,
  );
  return binge && allOut === null ? { ...binge, season: seasonNumber } : null;
}
