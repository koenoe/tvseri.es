import type { PausedItem } from '@tvseri.es/schemas';

import { formatWhen } from '@/lib/format/when';
import type { SeriesBase } from '@/lib/marking/types';
import { lastWatched } from '@/lib/marking/upNext';

/** "Last watched today", "… Wed", "… Aug 2", "… Jan 7, 2025": `formatWhen`'s ladder */
export function lastWatchedLine(
  item: Pick<PausedItem, 'lastWatchedAt'>,
  now: number,
): string {
  return `Last watched ${formatWhen(item.lastWatchedAt, now, { capital: false })}`;
}

/**
 * The empty lane's line: before anything is watched (day zero) what fills
 * the lane, after that that no show in progress has stalled, as Catching up
 * says "No episodes are piling up."
 */
export function pausedEmptyLine(dayZero: boolean): string {
  return dayZero
    ? 'Series you haven’t touched in 3 months.'
    : 'No series in progress has gone 3 months without a watch.';
}

/** The rows that stay after some were answered */
export function withoutAnswered<T extends Readonly<{ seriesId: number }>>(
  rows: ReadonlyArray<T>,
  answered: ReadonlySet<number>,
): T[] {
  return rows.filter((row) => !answered.has(row.seriesId));
}

/**
 * Has the show been watched since it paused (`at`, the overview's last
 * watch)? A newer dated watch of a regular episode in the store (a mark
 * from Almost done, the Remote, the show page in this tab) means it is no
 * longer paused: its row leaves, as it would on the next load.
 */
export function watchedSince(view: SeriesBase | undefined, at: number) {
  return view ? (lastWatched(view).at ?? 0) > at : false;
}
