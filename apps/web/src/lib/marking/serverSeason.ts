import type { SeriesBase } from './types';

/**
 * The view with one season's counts raised to what a server answer about
 * the viewer proves (Up next's tile, a control's state). The series answer
 * the store keeps can be a day old: its aired count lags on release day and
 * TMDB's episode count grows, while that answer was worked out when it was
 * read. Both counts only grow, so the larger stands, and a warm-up seed
 * never moves what the server drew. The same view when nothing is ahead, so
 * its progress stays cached (`progressOf`).
 */
export function withServerSeason(
  view: SeriesBase,
  read: Readonly<{
    seasonNumber: number;
    airedCount: number;
    episodeCount: number;
  }>,
): SeriesBase {
  const season = view.seasons.find(
    (candidate) => candidate.seasonNumber === read.seasonNumber,
  );
  if (
    !season ||
    (season.airedEpisodeCount >= read.airedCount &&
      season.episodeCount >= read.episodeCount)
  ) {
    return view;
  }
  const raised = {
    ...season,
    airedEpisodeCount: Math.max(season.airedEpisodeCount, read.airedCount),
    episodeCount: Math.max(season.episodeCount, read.episodeCount),
  };
  return {
    ...view,
    seasons: view.seasons.map((candidate) =>
      candidate === season ? raised : candidate,
    ),
  };
}
