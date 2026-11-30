/**
 * Plays as every service's reader reads them: when one counts as finished,
 * and the history's order for a service that keeps only the last playhead
 * per title (HBO Max, Disney+).
 */

/**
 * The last tenth is the credits. A service's own "completed" can't be
 * trusted: HBO's stays false at 97 %, and Big Little Lies stops 150–190 s
 * before the end at 91–94 %. "The last 300 s" adds nothing: where 300 s is
 * under a tenth of the runtime it is already past 90 %, and anywhere else
 * it would count a 22-minute episode stopped at 77 %.
 */
const FINISHED_SHARE = 0.9;

/** For a service that gives how much was played (0–1) */
export const finishedShare = (share: number): boolean =>
  share >= FINISHED_SHARE;

export const reachedCredits = ({
  position,
  runtime,
}: Readonly<{
  /** Seconds */
  position: number;
  /** Seconds; 0 when unknown */
  runtime: number;
}>): boolean => runtime > 0 && finishedShare(position / runtime);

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
