/**
 * A regular season and whether it has started airing; with its aired and
 * listed episode counts where they are known
 */
type ListedSeason = Readonly<{
  seasonNumber: number;
  started: boolean;
  aired?: number;
  episodes?: number;
  /** TMDB holds its place, undated (`isPlaceholderSeason`): never counted */
  placeholder?: boolean;
}>;

/** What comes next for a show that has started: a season, or the rest of one */
export type ComingSeason = Readonly<{
  season: number;
  /** TMDB lists it (a season after the last started, or the rest of that one) */
  listed: boolean;
  /** The latest season stopped partway with episodes still listed: its rest comes */
  resumes: boolean;
}>;

/** What a show's seasons say beside its status: "1 season · S02 renewed" */
export type SeasonsOutlook = Readonly<{
  /** Seasons that have started airing; while none has, the listed ones that count */
  airedSeasons: number;
  /** The listed season after the last one to air, for a returning show; null otherwise */
  renewedSeason: number | null;
}>;

/** The lowest listed season above `after`, or null when none is listed */
export const firstSeasonAfter = (
  seasonNumbers: ReadonlyArray<number>,
  after: number,
): number | null => {
  const later = seasonNumbers.filter((seasonNumber) => seasonNumber > after);
  return later.length > 0 ? Math.min(...later) : null;
};

/**
 * The one rule for "the coming season": the rest of the latest started
 * season when it stopped with listed episodes to come (a split season),
 * else the listed season after it, else the number after it. Null before
 * any season has started.
 */
export const comingSeasonOf = (
  seasons: ReadonlyArray<ListedSeason>,
): ComingSeason | null => {
  const started = seasons.filter((season) => season.started);
  if (started.length === 0) return null;
  const last = Math.max(...started.map((season) => season.seasonNumber));
  const latest = started.find((season) => season.seasonNumber === last);
  if (
    latest?.aired !== undefined &&
    latest.episodes !== undefined &&
    // none aired is unknown (TMDB's last episode a special), not a split
    latest.aired > 0 &&
    latest.aired < latest.episodes
  ) {
    return { listed: true, resumes: true, season: last };
  }
  const listed = firstSeasonAfter(
    seasons.map((season) => season.seasonNumber),
    last,
  );
  return listed === null
    ? { listed: false, resumes: false, season: last + 1 }
    : { listed: true, resumes: false, season: listed };
};

/**
 * TMDB's "Returning Series" only means not ended, and its season count
 * includes a season it lists before it airs. So a renewal is only claimed
 * when TMDB lists the season after the last one to air (`comingSeasonOf`:
 * not while the rest of a split season is still to come), and only aired
 * seasons are counted, so the row never reads "2 seasons · S02 renewed".
 * Before anything has aired the listed seasons are all there is to count,
 * placeholders aside, as the episode totals leave them out.
 */
export const seasonsOutlook = (
  status: string,
  seasons: ReadonlyArray<ListedSeason>,
): SeasonsOutlook => {
  const coming = comingSeasonOf(seasons);
  if (!coming) {
    return {
      airedSeasons: seasons.filter((season) => !season.placeholder).length,
      renewedSeason: null,
    };
  }
  return {
    airedSeasons: seasons.filter((season) => season.started).length,
    renewedSeason:
      status === 'Returning Series' && coming.listed && !coming.resumes
        ? coming.season
        : null,
  };
};
