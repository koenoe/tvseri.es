/**
 * Built here for every reader and writer: one item per watched episode in the
 * user's partition; gsi1 groups a user's episodes of one show, gsi2 holds the
 * dated ones by time. Never change a format: stored items keep the one they
 * were written with.
 */

const padded = (value: number) => value.toString().padStart(3, '0');

export const watchedPk = (userId: string) => `USER#${userId}`;

export const WATCHED_SK_PREFIX = 'SERIES#';

export const seriesSkPrefix = (seriesId: number | string) =>
  `${WATCHED_SK_PREFIX}${seriesId}#`;

export const episodeSk = (
  seriesId: number | string,
  seasonNumber: number,
  episodeNumber: number,
) =>
  `${seriesSkPrefix(seriesId)}S${padded(seasonNumber)}#E${padded(episodeNumber)}`;

/**
 * A `BETWEEN` range over one show's episodes from a season on (1 leaves the
 * specials out, 0 takes them in) to the last
 */
export const seriesSkRange = (
  seriesId: number | string,
  fromSeason: number,
): Readonly<{ from: string; to: string }> => ({
  from: `${seriesSkPrefix(seriesId)}S${padded(fromSeason)}`,
  to: `${seriesSkPrefix(seriesId)}S999#E999`,
});

/**
 * `SERIES#<id>#S<season>#E<episode>`: the series, season and episode of a
 * watched sort key. Both pad to three digits or more (seasons numbered by
 * year, soaps past episode 9999), so neither is capped here.
 */
export const EPISODE_SK = /^SERIES#(\d+)#S(\d{3,})#E(\d{3,})/;

export const seriesIndexPk = (userId: string, seriesId: number | string) =>
  `USER#${userId}#SERIES#${seriesId}`;

/** gsi1's sort-key prefix of one season; with its `#`, season 100 never matches 1000 */
export const seasonIndexPrefix = (seasonNumber: number) =>
  `S${padded(seasonNumber)}#`;

export const episodeIndexSk = (seasonNumber: number, episodeNumber: number) =>
  `${seasonIndexPrefix(seasonNumber)}E${padded(episodeNumber)}`;

export const historyIndexPk = (userId: string) => `USER#${userId}#WATCHED`;
