import type { ImportRow } from '@tvseri.es/schemas';

import { namesEpisode } from './netflixRow';

/** The watch provider name a synced Disney+ row carries */
const DISNEY_PLUS = 'Disney+';

/** What Disney+'s pages say about a played title */
type DisneyTitle = Readonly<{
  episode: number | null;
  season: number | null;
  /** The series' name; null for a film, or an episode whose series is unknown */
  series: string | null;
  /** The episode's own title (the film's, for a film) */
  title: string;
}>;

/**
 * One played Disney+ episode as an import row. The pages number seasons and
 * episodes, so the title is only the fallback. `watchedAt` null is "I don't
 * remember". `null` for a film, or an episode that names no series.
 */
export const disneyRow = (
  played: DisneyTitle,
  index: number,
  watchedAt: number | null,
): ImportRow | null => {
  if (played.series === null) {
    return null;
  }
  const row = {
    episode: played.episode ?? played.title.trim(),
    index,
    season: played.season ?? '',
    title: played.series.trim(),
    watchedAt,
    watchProvider: DISNEY_PLUS,
  };
  return namesEpisode(row) ? row : null;
};
