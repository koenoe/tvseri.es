import type { OutNowItem } from '@tvseri.es/schemas';
import { minutesFor } from '@tvseri.es/utils';

import { markedIn, openEpisodes } from '@/lib/marking/progress';
import type { SeriesBase } from '@/lib/marking/types';

/**
 * An Out now row (`GET /me/overview`) as the marking store has the show
 * now, as `liveAlmostDone` follows Almost done. A new episode leaves once
 * it has a mark (the row's eye, the Remote, the show page in the same tab).
 * A full season counts down as its episodes get marks, its time summed
 * again from the season's minutes (`seasonRuntimes`, Up next's; none when
 * not known), and leaves once none is open. An Undo brings it back; the
 * server's row, untouched, while the store agrees with it.
 */
export function liveOutNow(
  item: OutNowItem,
  view: SeriesBase | undefined,
  /** The season's minutes per episode, index = episode − 1 (`UpNextItem.seasonRuntimes`) */
  seasonRuntimes: ReadonlyArray<number> | undefined,
): OutNowItem | null {
  if (!view) {
    return item;
  }
  if (item.kind === 'episode') {
    return item.code && markedIn(view)(item.code) ? null : item;
  }
  const open = openEpisodes(view).filter(
    (ref) => ref.seasonNumber === item.season,
  );
  if (open.length === item.episodes) {
    return item;
  }
  if (open.length === 0) {
    return null;
  }
  const runtimeMinutes = seasonRuntimes
    ? minutesFor(
        open.map((ref) => ({
          episode: ref.episodeNumber,
          season: item.season,
        })),
        { [item.season]: seasonRuntimes },
        null,
      )
    : null;
  return { ...item, episodes: open.length, runtimeMinutes };
}
