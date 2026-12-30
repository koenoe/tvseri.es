import { episodeCode, type UpNextItem } from '@tvseri.es/schemas';

import { type CountedSeason, seasonBounds } from '../series/episodeKind';
import type { ShowProgress } from '../series/progress';

/*
 * The viewer's place in a show from its progress and seasons alone: no
 * facts, no clock. A client runs these on what it keeps (the web's marking
 * store), so this module stays light: it must not import the aired rule.
 */

/**
 * "3 of 15": a season's aired regular episodes watched, of its announced
 * ones (`seasonBounds`; 0 for a season the series doesn't list). From the
 * seasons and the progress alone, so a client counts as the API does.
 */
export const seasonCountsOf = (
  seasons: ReadonlyArray<CountedSeason>,
  progress: Pick<ShowProgress, 'seasons'>,
  season: number,
) => {
  const { count, episodeNumbers } = seasonBounds(seasons, season);
  return {
    ...(episodeNumbers && { episodeNumbers }),
    seasonTotal: count,
    seasonWatched:
      progress.seasons.find((counts) => counts.seasonNumber === season)
        ?.watched ?? 0,
  };
};

/** What Up next's tile says of where the viewer is in a show */
export type UpNextPlace = Pick<
  UpNextItem,
  | 'code'
  | 'episode'
  | 'episodeNumbers'
  | 'firstEpisodeNumber'
  | 'isLatest'
  | 'season'
  | 'seasonFinale'
  | 'seasonTotal'
  | 'seasonWatched'
  | 'toWatch'
> &
  Readonly<{ seasonDone: number }>;

/**
 * Where the viewer is, as Up next's tile says it: the first open episode,
 * its season's counts, Latest episode and Season finale. From the progress
 * (`showProgress`), the seasons and which are all out (`allOutOf`) alone,
 * so the overview builds its tiles with it and a client moves a tile after
 * a mark with it. Null when nothing aired is open.
 */
export const upNextPlaceOf = ({
  allOut,
  progress,
  seasons,
}: Readonly<{
  progress: Pick<ShowProgress, 'aired' | 'nextUp' | 'open' | 'seasons'>;
  seasons: ReadonlyArray<CountedSeason>;
  allOut: Pick<ReadonlySet<number>, 'has'>;
}>): UpNextPlace | null => {
  const next = progress.nextUp;
  if (!next) {
    return null;
  }
  const season = next.seasonNumber;
  const bounds = seasonBounds(seasons, season);
  // The latest aired regular episode (TMDB's latest can be a special)
  const latest = progress.aired.at(-1);
  return {
    code: episodeCode(next),
    episode: next.episodeNumber,
    ...(bounds.first === 1 ? {} : { firstEpisodeNumber: bounds.first }),
    isLatest:
      latest?.seasonNumber === season &&
      latest.episodeNumber === next.episodeNumber,
    season,
    // Done: the season's aired episodes, watched or skipped
    seasonDone:
      progress.seasons.find((counts) => counts.seasonNumber === season)?.done ??
      0,
    seasonFinale: next.episodeNumber === bounds.last && allOut.has(season),
    ...seasonCountsOf(seasons, progress, season),
    toWatch: progress.open.filter((ref) => ref.seasonNumber === season).length,
  };
};
