import { type AlmostDoneItem, episodeCode } from '@tvseri.es/schemas';
import { minutesFor } from '@tvseri.es/utils';

import { markedIn } from '@/lib/marking/progress';
import type { SeriesBase } from '@/lib/marking/types';

/**
 * An Almost done item (`GET /me/overview`) as the marking store has the
 * show now, the way `liveUpNext` follows Up next. Anchored on the episodes
 * the API named as still to watch: while none of them has a mark, the
 * server's item, untouched. Once one has (the row's eye, the Remote, the
 * show page in the same tab), it leaves the count and the segments, Next up
 * moves to the first one left, and the time left is summed again from the
 * season's minutes (`seasonRuntimes`, Up next's; none when not known); an
 * Undo brings it back. `null` once the season is finished (the show leaves
 * Almost done, as it does on the next load).
 */
export function liveAlmostDone(
  item: AlmostDoneItem,
  view: SeriesBase | undefined,
  /** The season's minutes per episode, index = episode − 1 (`UpNextItem.seasonRuntimes`) */
  seasonRuntimes: ReadonlyArray<number> | undefined,
): AlmostDoneItem | null {
  if (!view) {
    return item;
  }
  const isMarked = markedIn(view);
  const codeOf = (episodeNumber: number) =>
    episodeCode({ episodeNumber, seasonNumber: item.season });
  const left = item.unwatchedEpisodes.filter(
    (episode) => !isMarked(codeOf(episode)),
  );
  if (left.length === item.unwatchedEpisodes.length) {
    return item;
  }
  const [next] = left;
  if (next === undefined) {
    return null;
  }
  const runtimes = seasonRuntimes
    ? { [item.season]: seasonRuntimes }
    : undefined;
  return {
    ...item,
    code: codeOf(next),
    timeLeftMinutes: runtimes
      ? minutesFor(
          left.map((episode) => ({ episode, season: item.season })),
          runtimes,
          null,
        )
      : null,
    toGo: left.length,
    unwatchedEpisodes: left,
  };
}
