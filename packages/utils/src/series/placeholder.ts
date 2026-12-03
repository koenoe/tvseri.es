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
 * renewal (Dept. Q's S2: one TBA episode). It stays listed, so "S02
 * renewed" and Next season still read it, and counts in no total
 * (`countedSeasons`), not even before the show premieres.
 */
export const isPlaceholderSeason = (season: ListedSeason): boolean =>
  season.seasonNumber > 0 &&
  season.aired <= 0 &&
  !season.airDate &&
  !season.hasDatedEpisode;

type CountableSeason = Readonly<{
  seasonNumber: number;
  /** An episode aired, or its own air date has passed (the aired count's floor can miss one) */
  started: boolean;
  placeholder?: boolean;
}>;

/**
 * The seasons every episode total and season count counts: the regular
 * seasons that have started. One still to start counts nowhere, dated or
 * not: The Rookie's dated S9 would make "0 of 145" of its 144 aired. The
 * season airing now counts in full. Before the show premieres its listed
 * seasons are all it has, placeholders aside.
 */
export const countedSeasons = <T extends CountableSeason>(
  seasons: ReadonlyArray<T>,
): ReadonlyArray<T> => {
  const regular = seasons.filter((season) => season.seasonNumber > 0);
  const started = regular.filter((season) => season.started);
  return started.length > 0
    ? started
    : regular.filter((season) => !season.placeholder);
};

/**
 * Every episode of the seasons that count (`countedSeasons`), announced or
 * aired: a season's listed count, or its aired count where TMDB's lags.
 */
export const episodeTotal = (
  seasons: ReadonlyArray<
    CountableSeason & Readonly<{ episodes: number; aired: number }>
  >,
): number =>
  countedSeasons(seasons).reduce(
    (sum, season) => sum + Math.max(season.episodes, season.aired),
    0,
  );
