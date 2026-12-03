/**
 * A listed season as the placeholder rule reads it: its aired count, its own
 * air date ('' or absent when TMDB has none) and whether any of its
 * episodes is dated, where the caller knows (TMDB's next episode to air).
 */
type ListedSeason = Readonly<{
  seasonNumber: number;
  aired: number;
  airDate?: string | null;
  hasDatedEpisode?: boolean;
}>;

/**
 * The one placeholder rule: a regular season with nothing aired and no date
 * at all (not its own, not any episode's) is TMDB holding a place for a
 * renewal (Dept. Q's S2: one TBA episode). It is neither watchable nor
 * announced, so it counts in no episode total or season count; it stays
 * listed, so "S02 renewed" and Next season still read it. A season with a
 * dated premiere counts.
 */
export const isPlaceholderSeason = (season: ListedSeason): boolean =>
  season.seasonNumber > 0 &&
  season.aired <= 0 &&
  !season.airDate &&
  !season.hasDatedEpisode;

/** A season that counts: regular (specials never do) and no placeholder */
export const isCountedSeason = (
  season: Readonly<{ seasonNumber: number; placeholder?: boolean }>,
): boolean => season.seasonNumber > 0 && !season.placeholder;

/**
 * Every episode of the seasons that count (`isCountedSeason`), announced or
 * aired: a season's listed count, or its aired count where TMDB's lags.
 */
export const episodeTotal = (
  seasons: ReadonlyArray<
    Readonly<{
      seasonNumber: number;
      episodes: number;
      aired: number;
      placeholder?: boolean;
    }>
  >,
): number =>
  seasons
    .filter(isCountedSeason)
    .reduce((sum, season) => sum + Math.max(season.episodes, season.aired), 0);
