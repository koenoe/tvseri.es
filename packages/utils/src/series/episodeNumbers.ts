type CountedSeason = Readonly<{ seasonNumber: number; episodeCount: number }>;
type EpisodeAt = Readonly<{ seasonNumber: number; episodeNumber: number }>;

/**
 * How far TMDB's season count may trail the episodes it names before the
 * show reads as numbered on: a running season's count often lags its newest
 * episode by one or two (S2 lists 8 while E09 has aired). A show numbered on
 * lies a whole earlier season past it.
 */
const COUNT_LAG = 3;

/**
 * Each regular season's first episode number: TMDB numbers some shows (Naruto
 * Shippuden, One Piece) on across seasons (S2 runs E33…E53). Its details call
 * has no episode numbers per season, so that numbering is read from its
 * last/next episode lying well past its season's count, each season then
 * starting after the ones before. When the episodes TMDB names don't fit those
 * ranges, every season starts at 1.
 */
export const firstEpisodeNumbers = (
  seasons: ReadonlyArray<CountedSeason>,
  known: Readonly<{ last: EpisodeAt | null; next: EpisodeAt | null }>,
): Record<number, number> => {
  const regular = seasons
    .filter((season) => season.seasonNumber > 0)
    .sort((a, b) => a.seasonNumber - b.seasonNumber);
  const perSeason = Object.fromEntries(
    regular.map((season) => [season.seasonNumber, 1]),
  );
  const named = [known.last, known.next].filter(
    (episode): episode is EpisodeAt =>
      episode !== null && episode.seasonNumber > 0,
  );
  const countOf = (seasonNumber: number) =>
    regular.find((season) => season.seasonNumber === seasonNumber)
      ?.episodeCount ?? 0;
  const numberedOn = named.some(
    (episode) =>
      episode.episodeNumber > countOf(episode.seasonNumber) + COUNT_LAG,
  );
  if (!numberedOn) {
    return perSeason;
  }

  const counted: Record<number, number> = {};
  let first = 1;
  for (const season of regular) {
    counted[season.seasonNumber] = first;
    first += season.episodeCount;
  }
  // The running season (no later one has episodes yet) may lag its newest
  // episodes as above; an earlier season's range is closed by the next one
  const running = [...regular]
    .reverse()
    .find((season) => season.episodeCount > 0);
  const fits = named.every((episode) => {
    const start = counted[episode.seasonNumber];
    const slack =
      running && episode.seasonNumber >= running.seasonNumber ? COUNT_LAG : 0;
    return (
      start !== undefined &&
      episode.episodeNumber >= start &&
      episode.episodeNumber < start + countOf(episode.seasonNumber) + slack
    );
  });
  return fits ? counted : perSeason;
};

export type EpisodeNumbering = Readonly<{
  firstEpisodeNumber?: number;
  episodeNumbers?: ReadonlyArray<number>;
}>;

/** The listing is authoritative when a season skips numbers. */
export const firstEpisodeOf = (season: EpisodeNumbering): number =>
  season.episodeNumbers?.[0] ?? season.firstEpisodeNumber ?? 1;

/** The number at a one-based position, including the last aired episode. */
export const episodeNumberAt = (season: EpisodeNumbering, position: number) => {
  const listed = season.episodeNumbers;
  if (!listed?.length || position <= 0) {
    return firstEpisodeOf(season) + position - 1;
  }
  // A running season's published count can trail the episode it names.
  return (
    listed[position - 1] ??
    listed[listed.length - 1]! + position - listed.length
  );
};

/** How many episodes through this number, even across a gap. */
export const episodePosition = (season: EpisodeNumbering, number: number) => {
  const listed = season.episodeNumbers;
  if (!listed?.length) {
    return number - firstEpisodeOf(season) + 1;
  }
  const after = listed.findIndex((n) => n > number);
  return after < 0
    ? listed.length + number - listed[listed.length - 1]!
    : after;
};

export const episodeNumbersOf = (
  season: EpisodeNumbering,
  count: number,
): ReadonlyArray<number> => {
  if (season.episodeNumbers) {
    return season.episodeNumbers.slice(0, Math.max(0, count));
  }
  const first = firstEpisodeOf(season);
  return Array.from({ length: Math.max(0, count) }, (_, i) => first + i);
};

/**
 * The episode opens its season: its first real number (1 unless TMDB
 * numbers the show on across seasons; 1 for a season not listed).
 */
export const isSeasonPremiere = (
  episode: EpisodeAt,
  seasons: ReadonlyArray<EpisodeNumbering & Readonly<{ seasonNumber: number }>>,
): boolean =>
  episode.episodeNumber ===
  firstEpisodeOf(
    seasons.find((season) => season.seasonNumber === episode.seasonNumber) ??
      {},
  );
