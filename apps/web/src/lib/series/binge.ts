import type { Episode, WaitSeason } from '@tvseri.es/schemas';
import { allOutDay, bingeDayOf, isOver } from '@tvseri.es/utils';

/**
 * The season a member can wait out in full now, and its binge day: what
 * the Remote's B, the progress line's tail and the season header read
 */
export type AiringBinge = Readonly<{
  season: number;
  /** Its episodes: "All 10 out" */
  count: number;
  /** `YYYY-MM-DD` when all of it is out; null while not dated yet */
  date: string | null;
}>;

type AiringEpisode = Pick<
  Episode,
  'airDate' | 'episodeNumber' | 'seasonNumber'
> &
  Partial<Pick<Episode, 'episodeType'>>;

export type BingeSeries = Readonly<{
  status: string;
  lastEpisodeToAir?: AiringEpisode | null;
  nextEpisodeToAir?: AiringEpisode | null;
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

/** The season airing (or announced next), whose episodes the binge day reads */
export const airingSeasonOf = (series: BingeSeries): number | null =>
  series.nextEpisodeToAir?.seasonNumber ??
  series.lastEpisodeToAir?.seasonNumber ??
  null;

/** The rule's day: the API's ISO air dates by their UTC day */
const dayOf = (episode: AiringEpisode | null | undefined) =>
  episode ? { ...episode, airDate: episode.airDate.slice(0, 10) } : null;

/**
 * The airing season's binge day (`bingeDayOf`), from its episodes, while
 * there is a wait to choose: not for a season out at once, daily or over 26
 * episodes, nor once it is all out (the one rule) or the show is over (the
 * same ends as `heldSeason`)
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
  const next = dayOf(series.nextEpisodeToAir);
  if (seasonNumber === null || !season || isOver(series)) {
    return null;
  }
  const binge = bingeDayOf(
    episodes.map((episode) => ({
      airDate: episode.airDate.slice(0, 10),
      episodeNumber: episode.episodeNumber,
      ...(episode.episodeType && { episodeType: episode.episodeType }),
    })),
    series,
  );
  const allOut = allOutDay(
    {
      airDate: season.airDate.slice(0, 10),
      airedCount: season.numberOfAiredEpisodes ?? 0,
      episodeCount: season.numberOfEpisodes ?? episodes.length,
      firstEpisodeNumber: season.firstEpisodeNumber,
      last: dayOf(series.lastEpisodeToAir),
      next,
      seasonNumber,
      status: series.status,
    },
    now,
  );
  return binge && allOut === null ? { ...binge, season: seasonNumber } : null;
}

/**
 * The wait as a page shows it: the stored wait for the season `binge` is
 * for. A binge exists only while its season isn't all out and the show
 * isn't over (`heldSeason`'s ends, read in `airingBingeOf`), so a stored
 * wait for any other season is over.
 */
export const heldIn = (
  binge: AiringBinge | null | undefined,
  wait: WaitSeason | null | undefined,
): WaitSeason | null => (binge && wait?.season === binge.season ? wait : null);
