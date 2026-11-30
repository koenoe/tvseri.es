import type { ImportRow } from '@tvseri.es/schemas';

import { namesEpisode } from './netflixRow';

/** The watch provider name a synced HBO Max row carries */
const HBO_MAX = 'HBO Max';

/** What HBO Max's catalogue says about a played video */
type HboVideo = Readonly<{
  episodeNumber: number | null;
  /** The episode's own title */
  name: string;
  seasonNumber: number | null;
  /** The show's name, from the video's show (none for a film) */
  showName: string | null;
  /** `EPISODE`, `MOVIE`, … */
  videoType: string;
}>;

/**
 * One played HBO Max episode as an import row. The catalogue numbers seasons
 * and episodes, so the title is only the fallback. `watchedAt` null is "I
 * don't remember". `null` for a film, or an episode that names no show.
 */
export const hboRow = (
  video: HboVideo,
  index: number,
  watchedAt: number | null,
): ImportRow | null => {
  if (video.videoType !== 'EPISODE') {
    return null;
  }
  const row = {
    episode: video.episodeNumber ?? video.name.trim(),
    index,
    season: video.seasonNumber ?? '',
    title: video.showName?.trim() ?? '',
    watchedAt,
    watchProvider: HBO_MAX,
  };
  return namesEpisode(row) ? row : null;
};
