'use client';

import type { CatchingUpItem } from '@tvseri.es/schemas';
import { useEffect, useMemo, useRef } from 'react';

import { useSeriesViews } from '@/lib/marking/hooks';
import { useMarkingStoreApi } from '@/lib/marking/MarkingProvider';
import type { MarkingState } from '@/lib/marking/store';
import type { UpNextProof } from '@/lib/marking/upNext';
import useRouteRefresh from '@/lib/navigation/useRouteRefresh';
import { liveCatchingUp, needsFreshRun } from './live';

/**
 * The lane's Catching up items as the marking store has their shows now
 * (`liveCatchingUp`), and the overview read again (`router.refresh()`, as the
 * lane's other answers do) once a show's settled marks leave the server's item
 * behind (`needsFreshRun`). It watches the store's settled truth (`base`, with
 * no write still out), so the overview it reads has the write (a mark's request
 * writes the show's summary). One refresh per item and state: an overview that
 * has nothing new yet isn't read again. `rows` (each item with what its Up
 * next item proves) must keep its identity between renders.
 */
export default function useLiveCatchingUp(
  rows: ReadonlyArray<
    Readonly<{ item: CatchingUpItem; proof?: UpNextProof | undefined }>
  >,
): ReadonlyArray<CatchingUpItem | null> {
  const items = useMemo(() => rows.map((row) => row.item), [rows]);
  const views = useSeriesViews(items);
  const store = useMarkingStoreApi();
  const [, refresh] = useRouteRefresh();
  const refreshedFor = useRef(new Map<number, string>());
  const live = useMemo(
    () =>
      rows.map((row, index) =>
        liveCatchingUp(row.item, views[index], row.proof),
      ),
    [rows, views],
  );

  // a subscription to the marking store (an external store): no render
  // depends on it, it only asks the router for the overview again
  useEffect(() => {
    const isStale = (
      { item, proof }: (typeof rows)[number],
      state: MarkingState,
    ) => {
      const entry = state.series[item.seriesId];
      if (!entry || entry.pending.length > 0) {
        return false;
      }
      if (!needsFreshRun(item, entry.base, proof)) {
        return false;
      }
      const settled = liveCatchingUp(item, entry.base, proof);
      const key = `${item.episodes.join()}/${item.waiting}>${settled?.episodes.join() ?? ''}/${settled?.waiting ?? 0}`;
      if (refreshedFor.current.get(item.seriesId) === key) {
        return false;
      }
      refreshedFor.current.set(item.seriesId, key);
      return true;
    };
    const check = (state: MarkingState) => {
      // every item is checked, so each one's state is noted once
      const stale = rows.filter((row) => isStale(row, state));
      if (stale.length > 0) {
        refresh();
      }
    };
    check(store.getState());
    return store.subscribe(check);
  }, [rows, refresh, store]);

  return live;
}
