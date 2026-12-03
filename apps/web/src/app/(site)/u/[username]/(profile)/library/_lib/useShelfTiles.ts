'use client';

import type { LibraryIds, LibraryShelf } from '@tvseri.es/schemas';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { seriesProgress } from '@/lib/marking/progress';
import type { SeriesBase } from '@/lib/marking/types';
import type { TileView } from '@/lib/profile/tileView';
import { bumpCounts } from '../../_lib/shelfCounts';

/** Why a tile leaves its shelf (the counts follow) */
export type LeaveReason =
  | 'favourites-remove'
  /** N marked the last aired episode: the show moves to Finished */
  | 'finished'
  /** Watching again (Q latched, a new watch, Select): off Stopped */
  | 'resume'
  /** Marked from the Watchlist shelf: the API parks its watchlist entry */
  | 'started'
  /** ...and every aired episode is done */
  | 'started-finished'
  /** Stopped (Q, Paused, Select): off Watching */
  | 'stop'
  | 'watchlist-remove';

/** `marked`: a mark made on this page made the show leave (N finished it) */
export type LeaveHow = Readonly<{ marked?: boolean }>;

/** How each way of leaving moves the shelf counts */
const COUNT_CHANGE: Readonly<
  Record<LeaveReason, Partial<Record<LibraryShelf, number>>>
> = {
  'favourites-remove': { favourites: -1 },
  finished: { finished: 1, watching: -1 },
  resume: { stopped: -1, watching: 1 },
  started: { watching: 1, watchlist: -1 },
  'started-finished': { finished: 1, watchlist: -1 },
  stop: { stopped: 1, watching: -1 },
  'watchlist-remove': { watchlist: -1 },
};

/**
 * Why a show is off the watchlist now; null: still on. A show on the
 * Watchlist shelf has nothing regular watched, so any in its store `view`
 * is a mark made here, which counts at once: the library ids follow only
 * once it saved, and the Remote can close before that.
 */
export function offWatchlistReason(
  ids: LibraryIds,
  id: number,
  view?: SeriesBase,
): LeaveReason | null {
  const progress = view ? seriesProgress(view) : null;
  if (progress && progress.watched > 0) {
    return progress.isFinished ? 'started-finished' : 'started';
  }
  if (ids.watchlist.includes(id)) {
    return null;
  }
  if (ids.inProgress.includes(id)) {
    return 'started';
  }
  return ids.watched.includes(id) ? 'started-finished' : 'watchlist-remove';
}

const reverse = (change: Partial<Record<LibraryShelf, number>>) =>
  Object.fromEntries(
    Object.entries(change).map(([shelf, by]) => [shelf, -(by ?? 0)]),
  );

/** The shelves the store's stops decide (Watching leaves a stop, Stopped keeps one) */
const STOP_SHELVES: ReadonlyArray<LibraryShelf> = ['watching', 'stopped'];

/** Why a tile on a stop shelf is off it by the store's word; null: on it */
const offByStop = (
  shelf: LibraryShelf,
  state: boolean | undefined,
): LeaveReason | null => {
  if (state === undefined || !STOP_SHELVES.includes(shelf)) {
    return null;
  }
  if (shelf === 'watching') {
    return state ? 'stop' : null;
  }
  return state ? null : 'resume';
};

const isStopReason = (
  reason: LeaveReason | undefined,
): reason is 'resume' | 'stop' => reason === 'stop' || reason === 'resume';

/**
 * A shelf's tiles as they stand on this page: the loaded `items`
 * without the shows that left here (a Remote's W or F, N finishing a show,
 * a bulk action), and on Watching and Stopped as the marking store's
 * `stopped` says: a stop (Q, Paused, Select) leaves Watching at once, and
 * Watching again (Q latched, a new watch of a regular episode) leaves
 * Stopped; their Undo brings the tile back. The counts move with every
 * leave and come back with it. A new first page (`first`, another object)
 * is a new list (`list`): nothing has left it.
 *
 * `moving` is true from a leave until the exits are done (`settled`) or a
 * new list replaces them: the grid's layout animation runs only then.
 */
export default function useShelfTiles({
  first,
  items,
  shelf,
  stopped,
  username,
}: Readonly<{
  /** The server's first page: a new object is a new list */
  first: object;
  items: ReadonlyArray<TileView>;
  shelf: LibraryShelf;
  /** The store's stopped (`true`) and watching again (`false`) shows */
  stopped: Readonly<Record<number, boolean>>;
  username: string;
}>) {
  const [left, setLeft] = useState<ReadonlyMap<number, LeaveReason>>(
    () => new Map(),
  );
  const [moving, setMoving] = useState(false);
  const [seed, setSeed] = useState({ first, list: 0 });
  if (seed.first !== first) {
    setSeed({ first, list: seed.list + 1 });
    setLeft(new Map());
    // the old list's exits are cut with it: their `settled` never comes
    setMoving(false);
  }

  const tiles = useMemo(
    () =>
      items.filter((tile) => {
        const state = stopped[tile.id];
        const reason = left.get(tile.id);
        // The store's stop wins over a stop or Watching again leaving (its
        // Undo); any other leave (N finishing the show) still stands
        if (
          state !== undefined &&
          STOP_SHELVES.includes(shelf) &&
          (reason === undefined || isStopReason(reason))
        ) {
          return offByStop(shelf, state) === null;
        }
        return reason === undefined;
      }),
    [items, left, shelf, stopped],
  );
  const leave = useCallback(
    (ids: ReadonlyArray<number>, reason: LeaveReason, how?: LeaveHow) => {
      setMoving(true);
      setLeft(
        (was) => new Map([...was, ...ids.map((id) => [id, reason] as const)]),
      );
      // Only N finishing the show here lands it on Finished (the sidebar's
      // count rings): never a show the store first had finished
      const landed =
        reason === 'finished' && how?.marked ? 'finished' : undefined;
      for (const _ of ids) {
        bumpCounts(username, COUNT_CHANGE[reason], landed);
      }
    },
    [username],
  );
  const comeBack = useCallback(
    (ids: ReadonlyArray<number>, reason: LeaveReason) => {
      setLeft((was) => new Map([...was].filter(([id]) => !ids.includes(id))));
      const back = reverse(COUNT_CHANGE[reason]);
      for (const _ of ids) {
        bumpCounts(username, back);
      }
    },
    [username],
  );

  // The store's stops move the tiles and the counts: a stop made anywhere on
  // this page leaves (counted once: a bulk action counted its own), and its
  // Undo comes back
  useEffect(() => {
    for (const tile of items) {
      const reason = left.get(tile.id);
      const off = offByStop(shelf, stopped[tile.id]);
      if (off && reason === undefined) {
        leave([tile.id], off);
      } else if (!off && isStopReason(reason)) {
        comeBack([tile.id], reason);
      }
    }
  }, [comeBack, items, leave, left, shelf, stopped]);

  const settled = useCallback(() => setMoving(false), []);

  return {
    comeBack,
    leave,
    list: seed.list,
    moving,
    settled,
    tiles,
  } as const;
}
