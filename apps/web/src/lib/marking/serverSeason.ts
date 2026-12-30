import type { SeriesBase } from './types';

/** A season's counts as a server answer about the viewer proves them */
export type ServerSeason = Readonly<{
  seasonNumber: number;
  airedCount: number;
  episodeCount: number;
  /** absent: 1 */
  firstEpisodeNumber?: number;
  episodeNumbers?: ReadonlyArray<number>;
}>;

/**
 * The view with one season's counts raised to what a server answer about
 * the viewer proves (Up next's tile, a control's state). The series answer
 * the store keeps can be a day old: its aired count lags on release day and
 * TMDB's episode count grows, while that answer was worked out when it was
 * read. Both counts only grow, so the larger stands, and a warm-up seed
 * never moves what the server drew. A season the seed doesn't list yet (a
 * premiere listed since) is added. The same view when nothing is ahead, so
 * its progress stays cached (`progressOf`).
 */
export function withServerSeason(
  view: SeriesBase,
  read: ServerSeason,
): SeriesBase {
  const season = view.seasons.find(
    (candidate) => candidate.seasonNumber === read.seasonNumber,
  );
  if (!season) {
    const added = {
      airedEpisodeCount: read.airedCount,
      episodeCount: Math.max(read.episodeCount, read.airedCount),
      seasonNumber: read.seasonNumber,
      ...(read.episodeNumbers && { episodeNumbers: read.episodeNumbers }),
      ...(read.firstEpisodeNumber === undefined || read.firstEpisodeNumber === 1
        ? {}
        : { firstEpisodeNumber: read.firstEpisodeNumber }),
    };
    return { ...view, seasons: [...view.seasons, added] };
  }
  if (
    season.airedEpisodeCount >= read.airedCount &&
    season.episodeCount >= read.episodeCount &&
    (!read.episodeNumbers ||
      season.episodeCount > read.episodeCount ||
      read.episodeNumbers.join() === season.episodeNumbers?.join())
  ) {
    return view;
  }
  const { episodeNumbers: prior, firstEpisodeNumber, ...rest } = season;
  const episodeCount = Math.max(season.episodeCount, read.episodeCount);
  const episodeNumbers =
    read.episodeNumbers?.length === episodeCount
      ? read.episodeNumbers
      : prior?.length === episodeCount
        ? prior
        : undefined;
  // A filled leading gap retires the old first number with the listing.
  const first =
    episodeNumbers?.[0] ??
    read.firstEpisodeNumber ??
    (prior ? 1 : firstEpisodeNumber);
  const raised = {
    ...rest,
    ...(first && first !== 1 && { firstEpisodeNumber: first }),
    ...(episodeNumbers && { episodeNumbers }),
    airedEpisodeCount: Math.max(season.airedEpisodeCount, read.airedCount),
    episodeCount,
  };
  return {
    ...view,
    seasons: view.seasons.map((candidate) =>
      candidate === season ? raised : candidate,
    ),
  };
}
