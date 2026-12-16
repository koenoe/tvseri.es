import { formatGrouped } from '@tvseri.es/utils';

/**
 * A genre landing's section words, for the web's landing and the app's
 * answer alike. The ranked list's title is `bestTitle` (its count is the
 * list's).
 */

/** The best list's floor of TMDB votes */
export const GENRE_BEST_VOTES = 1000;
/** "New in": first aired in this many months */
export const GENRE_NEW_MONTHS = 12;

export const GENRE_COPY = {
  bestSubtitle: `Highest rated on TMDB, ${formatGrouped(GENRE_BEST_VOTES)}+ votes`,
  freshSubtitle: `First aired in the last ${GENRE_NEW_MONTHS} months`,
  trendingSubtitle: 'This week on TMDB',
} as const;

/** The genre's name inside a sentence ("New in crime") */
export const genreLower = (name: string): string => name.toLowerCase();

export function genreTitles(name: string) {
  const lower = genreLower(name);
  return {
    end: `That’s the best of ${lower}`,
    fresh: `New in ${lower}`,
    kind: `${name} by kind`,
    kindSwitch: `Kind of ${lower}`,
    trending: `Trending in ${name}`,
  } as const;
}
