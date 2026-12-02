import { isOver } from './status';

/**
 * Wait for the full season as every place shows it (the overview, the
 * calendar, the show page, the Remote's key, the Library): the stored wait
 * while its season isn't all out (the one rule) and the show isn't over.
 * The stored wait outlives its season, so nothing reads it raw.
 */
export const heldSeason = <T extends Readonly<{ season: number }>>(
  wait: T | null | undefined,
  show: Readonly<{
    /** The one rule (`allOutDay`) for a season of this show */
    isAllOut: (season: number) => boolean;
    status: string;
    nextEpisodeToAir?: object | null;
  }>,
): T | null =>
  wait && !isOver(show) && !show.isAllOut(wait.season) ? wait : null;
