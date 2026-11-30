import type { ImportRow } from '@tvseri.es/schemas';

import { namesEpisode } from './netflixRow';

/**
 * The watch provider name a synced Apple TV+ row carries: TMDB's, as the
 * sync's provider (`APPLE_TV_WATCH_PROVIDER`) names it
 */
const APPLE_TV = 'Apple TV';

/** An episode as Apple's TV app lists it (its shelves and a show's episodes) */
type AppleTvEpisode = Readonly<{
  episodeNumber: number | null;
  seasonNumber: number | null;
  showTitle: string;
  title: string;
}>;

/**
 * One Apple TV+ episode as an import row, dated by the caller. Apple numbers
 * its seasons and episodes; without a number, the episode's title is what
 * the matcher has. `null` when it names no show or no episode.
 */
export const appleTvRow = (
  episode: AppleTvEpisode,
  index: number,
  watchedAt: number,
): ImportRow | null => {
  const row = {
    episode: episode.episodeNumber ?? episode.title.trim(),
    index,
    season: episode.seasonNumber ?? '',
    title: episode.showTitle.trim(),
    watchedAt,
    watchProvider: APPLE_TV,
  };
  return namesEpisode(row) ? row : null;
};
