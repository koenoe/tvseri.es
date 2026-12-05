'use client';

import { type AiringBinge, episodeCode } from '@tvseri.es/schemas';
import { isSnoozed } from '@tvseri.es/utils';
import { useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { useToastShowing } from '@/components/ui/toast/toastShowing';
import { useSeriesView } from '@/lib/marking/hooks';
import {
  episodeTotalOf,
  nextEpisode,
  seriesProgress,
} from '@/lib/marking/progress';
import type { SeriesBase } from '@/lib/marking/types';

import {
  progressPercent,
  type TileView,
  watchingFacts,
} from '@/lib/profile/tileView';
import { knownBinge } from '@/lib/series/airingBingeClient';
import { waitingIn } from '@/lib/series/binge';
import { subscribeCachedJson } from '@/lib/series/useCachedJson';

/**
 * Whether the tile waits for the full season now: by the binge day the tab
 * read (B on its Remote), else as the server read it while the store still
 * has the wait
 */
const waitsNow = (
  tile: TileView,
  view: SeriesBase,
  binge: AiringBinge | null | undefined,
) =>
  binge === undefined
    ? tile.waiting !== undefined && Boolean(view.prefs?.waitSeason)
    : waitingIn(binge, view.prefs?.waitSeason) !== null;

/**
 * When the tile's snooze runs out, as the store's prefs say now (S in this
 * tab), else as the server read it; `null` snoozed with no date, absent
 * when not snoozed
 */
const snoozedUntilNow = (
  tile: TileView,
  view: SeriesBase,
  now: number,
): number | null | undefined => {
  if (!view.prefs) {
    return tile.on.snoozed ? (tile.snoozedUntil ?? null) : undefined;
  }
  return isSnoozed(view.prefs, now)
    ? (view.prefs.snoozedUntil ?? null)
    : undefined;
};

/**
 * A Watching tile as the marking store has the show once the Remote seeded
 * it (pure): the next code, what is left (or what it waits for, B in this
 * tab; a snooze, S), the progress line, worded by `watchingFacts` as the
 * server's tile is.
 */
export function liveWatchingTile(
  tile: TileView,
  view: SeriesBase,
  binge?: AiringBinge | null,
  now = Date.now(),
): TileView {
  const progress = seriesProgress(view);
  const next = nextEpisode(view);
  const total = episodeTotalOf(view);
  // What is left: aired, neither watched nor skipped (the server's toWatch)
  const waits = waitsNow(tile, view, binge);
  const count = binge?.count ?? tile.waiting?.count;
  const snoozedUntil = snoozedUntilNow(tile, view, now);
  const meta = watchingFacts({
    progress: {
      airing: tile.airing === true,
      toWatch: progress.left,
      ...(waits && {
        waiting: {
          ...(count !== undefined && { count }),
          date: binge?.date ?? tile.waiting?.date ?? null,
        },
      }),
    },
    ...(snoozedUntil !== undefined && { snoozedUntil }),
  });
  return {
    ...tile,
    // Waiting or snoozed, the next episode isn't asked for: what it waits
    // for takes its place
    code:
      next && !waits && snoozedUntil === undefined ? episodeCode(next) : null,
    line:
      total > 0
        ? {
            aired: progressPercent(progress.aired, total),
            // Done: watched or skipped
            watched: progressPercent(progress.done, total),
          }
        : tile.line,
    meta,
  };
}

/**
 * A Watching tile that follows the store: N on its Remote moves its code
 * and line at once, and a show with nothing aired left leaves the shelf
 * once the mark's toast has closed (`onFinished`). `marked` says a mark
 * made here finished it: the store had the show unfinished first (a
 * show it first has finished, from another page or tab, just leaves).
 */
export function useLiveWatchingTile(
  tile: TileView,
  enabled: boolean,
  onFinished: (marked: boolean) => void,
): TileView {
  const view = useSeriesView(tile.id);
  // the binge day its Remote read (B), so Waiting shows at once
  const binge = useSyncExternalStore(
    subscribeCachedJson,
    () => knownBinge(tile.id),
    () => undefined,
  );
  const live = useMemo(
    () => (enabled && view ? liveWatchingTile(tile, view, binge) : tile),
    [binge, enabled, tile, view],
  );
  // Finished as the lists have it (skipped counts as done): it leaves Watching
  const complete = Boolean(enabled && view && seriesProgress(view).isFinished);
  const [sawUnfinished, setSawUnfinished] = useState(false);
  if (enabled && view && !complete && !sawUnfinished) {
    setSawUnfinished(true);
  }
  // Waits for the toast, so its Undo never brings back a tile already gone
  const toastShowing = useToastShowing();
  useEffect(() => {
    if (complete && !toastShowing) {
      onFinished(sawUnfinished);
    }
  }, [complete, toastShowing, onFinished, sawUnfinished]);
  return live;
}
