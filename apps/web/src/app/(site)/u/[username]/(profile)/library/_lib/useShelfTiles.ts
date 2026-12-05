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
  /** Snoozed (S, Paused): off Watching */
  | 'snooze'
  /** Stopped while snoozed (Q on the Snoozed shelf): off Snoozed */
  | 'snooze-stop'
  /** Back to watching (S latched, a snooze running out): off Snoozed */
  | 'unsnooze'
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
  snooze: { snoozed: 1, watching: -1 },
  'snooze-stop': { snoozed: -1, stopped: 1 },
  started: { watching: 1, watchlist: -1 },
  'started-finished': { finished: 1, watchlist: -1 },
  stop: { stopped: 1, watching: -1 },
  unsnooze: { snoozed: -1, watching: 1 },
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

/** What the store says about a series' `paused` answer; absent: nothing */
type SetAside = Readonly<{
  /** The store's stopped (`true`) and watching again (`false`) shows */
  stopped: Readonly<Record<number, boolean>>;
  /** The seeded shows' snoozes (`useSnoozedShows`) */
  snoozed: Readonly<Record<number, boolean>>;
}>;

/**
 * Why a tile is off its shelf by the store's word; null: on it, or the
 * store doesn't know. Watching leaves a stop or a snooze, Stopped keeps a
 * stop, Snoozed keeps a snooze; every other shelf ignores them.
 */
const offBySetAside = (
  shelf: LibraryShelf,
  id: number,
  { snoozed, stopped }: SetAside,
): LeaveReason | null => {
  if (shelf === 'watching') {
    if (stopped[id] === true) return 'stop';
    return snoozed[id] === true ? 'snooze' : null;
  }
  if (shelf === 'stopped') {
    return stopped[id] === false ? 'resume' : null;
  }
  if (shelf === 'snoozed' && snoozed[id] === false) {
    return stopped[id] === true ? 'snooze-stop' : 'unsnooze';
  }
  return null;
};

/** Whether the store decides the tile here (see `offBySetAside`) */
const decides = (shelf: LibraryShelf, id: number, aside: SetAside) =>
  (shelf === 'watching' &&
    (aside.stopped[id] !== undefined || aside.snoozed[id] !== undefined)) ||
  (shelf === 'stopped' && aside.stopped[id] !== undefined) ||
  (shelf === 'snoozed' && aside.snoozed[id] !== undefined);

const SET_ASIDE_REASONS: ReadonlyArray<LeaveReason> = [
  'resume',
  'snooze',
  'snooze-stop',
  'stop',
  'unsnooze',
];

const isSetAsideReason = (reason: LeaveReason | undefined) =>
  reason !== undefined && SET_ASIDE_REASONS.includes(reason);

const NONE: Readonly<Record<number, boolean>> = {};

/**
 * A shelf's tiles as they stand on this page: the loaded `items`
 * without the shows that left here (a Remote's W or F, N finishing a show,
 * a bulk action), and on Watching and Stopped as the marking store's
 * `stopped` says: a stop (Q, Paused, Select) leaves Watching at once, and
 * Watching again (Q latched, a new watch of a regular episode) leaves
 * Stopped; on Watching and Snoozed as its `snoozed` says: a snooze (S)
 * leaves Watching, Back to watching or a stop leaves Snoozed. Their Undo
 * brings the tile back. The counts move with every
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
  snoozed = NONE,
  stopped,
  username,
}: Readonly<{
  /** The server's first page: a new object is a new list */
  first: object;
  items: ReadonlyArray<TileView>;
  shelf: LibraryShelf;
  /** The seeded shows' snoozes (`useSnoozedShows`): true while snoozed */
  snoozed?: Readonly<Record<number, boolean>>;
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

  const aside = useMemo(() => ({ snoozed, stopped }), [snoozed, stopped]);
  const tiles = useMemo(
    () =>
      items.filter((tile) => {
        const reason = left.get(tile.id);
        // The store's stop or snooze wins over a set-aside leaving (its
        // Undo); any other leave (N finishing the show) still stands
        if (
          decides(shelf, tile.id, aside) &&
          (reason === undefined || isSetAsideReason(reason))
        ) {
          return offBySetAside(shelf, tile.id, aside) === null;
        }
        return reason === undefined;
      }),
    [aside, items, left, shelf],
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

  // The store's stops and snoozes move the tiles and the counts: one made
  // anywhere on this page leaves (counted once: a bulk action counted its
  // own), and its Undo comes back
  useEffect(() => {
    for (const tile of items) {
      const reason = left.get(tile.id);
      const off = offBySetAside(shelf, tile.id, aside);
      if (off && reason === undefined) {
        leave([tile.id], off);
      } else if (!off && reason !== undefined && isSetAsideReason(reason)) {
        comeBack([tile.id], reason);
      }
    }
  }, [aside, comeBack, items, leave, left, shelf]);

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
