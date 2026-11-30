import type { ImportRow } from '@tvseri.es/schemas';

import { namesEpisode } from './netflixRow';

/**
 * The watch provider name a synced Paramount+ row carries: TMDB's, as the
 * sync's provider (`PARAMOUNT_PLUS_WATCH_PROVIDER`) names it
 */
const PARAMOUNT_PLUS = 'Paramount Plus';

/**
 * An episode as a Paramount+ show's episode list gives it: the season and
 * episode numbers as strings, empty when it has none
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
 * One played Paramount+ episode as an import row, dated by the caller.
 * Without a number, the episode's title is what the matcher has. `null` when
 * it names no show or no episode.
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
