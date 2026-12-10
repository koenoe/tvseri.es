import type { PersonWatched, PersonWatchedItem } from '@tvseri.es/schemas';
import { plural } from '@tvseri.es/utils';

/**
 * The viewer's watched layer (signed in only). A credit watched completely
 * takes the plain ✓ ("62 of 62 watched", "Watched"); a partial count takes
 * the eye ("10 of 20 watched"), because a ✓ would say complete.
 */
export type CreditWatched = Readonly<{
  complete: boolean;
  /** Career: "62 of 62 watched", "10 of 20 watched" */
  count: string;
  /** Shows row: "Watched" or "10 of 20 watched" */
  row: string;
  /** The watched share, 0–1: Career fills the bar's runs in order to it */
  fraction: number;
  /** Phone Shows row: "Watched" or "10 of 20" */
  short: string;
  /** The count without the word: "62 of 62", "10 of 20" */
  tally: string;
}>;

export function creditWatched(
  item: Pick<PersonWatchedItem, 'episodeCount' | 'episodesWatched' | 'state'>,
): CreditWatched {
  const { episodeCount: of, episodesWatched: seen } = item;
  const complete = item.state === 'watched' || (of > 0 && seen >= of);
  const count = of > 0 ? `${seen} of ${of} watched` : `${seen} watched`;
  const tally = of > 0 ? `${seen} of ${of}` : count;
  return {
    complete,
    count,
    fraction: complete ? 1 : of > 0 ? Math.min(1, seen / of) : 0,
    row: complete ? 'Watched' : count,
    short: complete ? 'Watched' : tally,
    tally,
  };
}

/** "Watched **74 episodes**, 3 of 67 series" */
export const watchedLine = (watched: PersonWatched) => ({
  episodes: plural(watched.episodes, 'episode'),
  shows: `${watched.shows} of ${plural(watched.totalShows, 'series')}`,
});
