import type { Episode, WaitSeason } from '@tvseri.es/schemas';
import {
  allOutOf,
  type BingeDay,
  bingeDayOf,
  isOver,
  previousSeasonCount,
  waitingSeason,
} from '@tvseri.es/utils';

import { isPlaceholderIn } from './seasons';

/**
 * The season a member can wait out in full now, and its binge day: what
 * the Remote's B, the progress line's tail and the season header read
 */
export type AiringBinge = BingeDay & Readonly<{ season: number }>;

/** An episode TMDB names as the show's last or next (`TvSeries`) */
type BingeEpisode = Pick<
  Episode,
  'airDate' | 'episodeNumber' | 'seasonNumber'
> &
  Partial<Pick<Episode, 'episodeType'>>;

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
      firstEpisodeNumber?: number;
    }>
  >;
}>;

/**
 * The season airing (or announced next), whose episodes the binge day
 * reads; null when the show is over (`isOver`: nothing to wait for, so no
 * season read)
 */
export const airingSeasonOf = (series: BingeSeries): number | null =>
  isOver(series)
    ? null
    : (series.nextEpisodeToAir?.seasonNumber ??
      series.lastEpisodeToAir?.seasonNumber ??
      null);

/** The rule's day: the API's ISO air dates by their UTC day */
const dayOf = (episode: BingeEpisode | null | undefined) =>
  episode ? { ...episode, airDate: episode.airDate.slice(0, 10) } : null;

/**
 * The airing season's binge day (`bingeDayOf`), from its episodes, while
 * there is a wait to choose: not for a season out at once, daily or over 26
 * episodes, nor once it is all out (`allOutOf`, the aired counts the API
 * sends from the same rule the overview reads) or the show is over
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
  const isPlaceholder = isPlaceholderIn(series);
  const previousCount = previousSeasonCount(
    (series.seasons ?? []).map((candidate) => ({
      episodeCount: candidate.numberOfEpisodes ?? 0,
      placeholder: isPlaceholder(candidate),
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

/**
 * The wait as a page shows it (`waitingSeason`): a binge exists only while its
 * season isn't all out and the show isn't over (`airingBingeOf`), so the
 * wait holds for that season and no other
 */
export const waitingIn = (
  binge: AiringBinge | null | undefined,
  wait: WaitSeason | null | undefined,
): WaitSeason | null =>
  waitingSeason(wait, {
    isAllOut: (season) => season !== binge?.season,
    over: false,
  });
