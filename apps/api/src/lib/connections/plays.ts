/**
 * Plays read from a service that keeps only the last playhead per title
 * (HBO Max, Disney+): no list of plays, so whether one finished and the
 * history's order are worked out here, the same for each.
 */

/**
 * The credits, at most. The services' own "completed" can't be trusted:
 * HBO's stays false at 97 %, and Big Little Lies stops 150–190 s before the
 * end at 91–94 %.
 */
const CREDITS_SECONDS = 300;
const FINISHED_SHARE = 0.95;

export const reachedCredits = ({
  position,
  runtime,
}: Readonly<{
  /** Seconds */
  position: number;
  /** Seconds; 0 when unknown */
  runtime: number;
}>): boolean =>
  runtime > 0 &&
  (runtime - position <= CREDITS_SECONDS ||
    position / runtime >= FINISHED_SHARE);

/** Newest first; the ties by key, so a page holds the same plays each read */
export const newestFirst = (
  a: Readonly<{ key: string; watchedAt: number }>,
  b: Readonly<{ key: string; watchedAt: number }>,
): number =>
  b.watchedAt - a.watchedAt || (a.key < b.key ? -1 : a.key > b.key ? 1 : 0);

/**
 * Not one played episode named: the service's naming changed, and leaving
 * them all out would read as no history
 */
export const noneNamed = (episodes: number, nameless: number): boolean =>
  episodes > 0 && nameless === episodes;
