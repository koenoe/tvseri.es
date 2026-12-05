import type { ImportRow } from '@tvseri.es/schemas';

import { namesEpisode } from './netflixRow';

/** TMDB's name, as `PARAMOUNT_PLUS_WATCH_PROVIDER` has it */
const PARAMOUNT_PLUS = 'Paramount Plus';

/**
 * As a show's episode list gives it: numbers as strings, empty when it has none
 */
type ParamountEpisode = Readonly<{
  episodeNumber: string;
  seasonNumber: string;
  showTitle: string;
  title: string;
}>;

const numberOf = (text: string): number | null =>
  /^\d+$/.test(text.trim()) ? Number(text.trim()) : null;

/**
 * Dated by the caller. Without a number, the matcher has the episode's title.
 * `null` when it names no show or no episode.
 */
export const paramountRow = (
  episode: ParamountEpisode,
  index: number,
  watchedAt: number,
): ImportRow | null => {
  const row = {
    episode: numberOf(episode.episodeNumber) ?? episode.title.trim(),
    index,
    season: numberOf(episode.seasonNumber) ?? '',
    title: episode.showTitle.trim(),
    watchedAt,
    watchProvider: PARAMOUNT_PLUS,
  };
  return namesEpisode(row) ? row : null;
};
