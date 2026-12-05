import type { SeriesFacts, WaitSeason } from '@tvseri.es/schemas';

import { allOutSeasonsAt } from './airedAt';
import { isOver } from './status';

/**
 * Wait for the full season, the one rule for every place that shows it
 * (the overview, the calendar, the show page, the Remote's key, the
 * Library, the lanes). The stored wait outlives its season, so nothing
 * reads it raw: `waitingSeason` says whether it still holds.
 */

/**
 * The stored wait while it holds: its season isn't all out (`allOutOf`)
 * and the show isn't over (`isOver`); null otherwise
 */
export const waitingSeason = <T extends Readonly<{ season: number }>>(
  wait: T | null | undefined,
  show: Readonly<{
    /** The one rule for a season of this show */
    isAllOut: (season: number) => boolean;
    /** No more episodes are coming (`isOver`) */
    over: boolean;
  }>,
): T | null =>
  wait && !show.over && !show.isAllOut(wait.season) ? wait : null;

/** `waitingSeason` read from the show's facts at `now`: the calendar's and the Library's */
export const waitingSeasonAt = <T extends Readonly<{ season: number }>>(
  wait: T | null | undefined,
  facts: Pick<
    SeriesFacts,
    'lastEpisodeToAir' | 'nextEpisodeToAir' | 'seasons' | 'status'
  >,
  now: number,
): T | null => {
  if (!wait) {
    return null;
  }
  const allOut = allOutSeasonsAt(facts, now);
  return waitingSeason(wait, {
    isAllOut: (season) => allOut.has(season),
    over: isOver(facts),
  });
};

/**
 * A waiting season sets the show aside from every "watch this now" block while
 * its next episode to watch is in that season (none left counts too); one
 * still watching an earlier season stays
 */
export const isSetAside = (
  waiting: Readonly<{ season: number }> | null,
  nextSeason: number | null | undefined,
): boolean =>
  waiting !== null && (nextSeason ?? waiting.season) >= waiting.season;

/**
 * A new watch of a regular episode of the season waited for, after the wait
 * was chosen, ends it: you started, so you aren't waiting
 */
export const endsWait = (
  wait: Pick<WaitSeason, 'at' | 'season'> | null | undefined,
  watch: Readonly<{ seasonNumber: number; watchedAt: number }>,
): boolean =>
  wait != null &&
  watch.seasonNumber === wait.season &&
  watch.watchedAt > wait.at;

/**
 * Where TMDB moved the binge day from since the wait was chosen: the day it
 * was chosen with, when both are dated and differ ("Moved from Dec 18")
 */
export const movedFrom = (
  wait: Pick<WaitSeason, 'until'> | null | undefined,
  date: string | null | undefined,
): string | undefined =>
  wait?.until && date && wait.until !== date ? wait.until : undefined;
