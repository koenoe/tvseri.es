'use client';

import { ACCOUNT_GONE } from '@tvseri.es/constants';
import type {
  EpisodeRef,
  LibraryIds,
  StoppedAt,
  UpNextItem,
} from '@tvseri.es/schemas';
import { isSnoozed } from '@tvseri.es/utils';
import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
} from 'react';
import { useShallow } from 'zustand/shallow';
import { readDisplayUsername } from '@/auth/displayUsername';
import {
  forgetViewer,
  readSignedIn,
  subscribeToSignedIn,
} from '@/components/menu/displayCookie';
import { readAs } from '@/lib/api/readAs';
import { knownBinge } from '@/lib/series/airingBingeClient';
import { subscribeCachedJson } from '@/lib/series/useCachedJson';
import { ensureSeries } from './ensureSeries';
import { isNewToViewer } from './librarySets';
import { useMarkingStore, useMarkingStoreApi } from './MarkingProvider';
import {
  codeOf,
  episodeState,
  nextEpisode,
  type SeriesProgress,
  seriesProgress,
} from './progress';
import { LibraryIdsSchema } from './schemas';
import { isStoppedHere, stoppedPlace } from './stop';
import type { MarkingStore, MarkingStoreApi } from './store';
import type {
  EpisodeState,
  ListStatus,
  SeriesBase,
  WatchRecord,
} from './types';
import { liveUpNext } from './upNext';
import { setAsideByWait } from './wait';

/** The show as every control draws it (base + pending), once seeded. */
export function useSeriesView(seriesId: number): SeriesBase | undefined {
  return useMarkingStore((state) => state.series[seriesId]?.view);
}

/**
 * One answer about the show's marks (a primitive: "complete?", "unavailable?"),
 * re-rendering only when that answer changes, not on every mark the way the
 * whole view (`useSeriesView`) does. `answer` gets `undefined` until the show
 * is seeded; keep it stable (module level, or `useCallback`).
 *
 * @example
 * const complete = useSeriesAnswer(id, (view) => view ? seriesProgress(view).isComplete : false);
 */
export function useSeriesAnswer<
  T extends boolean | number | string | null | undefined,
>(seriesId: number, answer: (view: SeriesBase | undefined) => T): T {
  const select = useCallback(
    (state: MarkingStore) => answer(state.series[seriesId]?.view),
    [answer, seriesId],
  );
  return useMarkingStore(select);
}

/** `undefined` until the show is seeded. */
export function useEpisodeState(
  seriesId: number,
  ref: EpisodeRef,
): EpisodeState | undefined {
  return useMarkingStore((state) => {
    const view = state.series[seriesId]?.view;
    return view ? episodeState(view, ref) : undefined;
  });
}

/** The watched record (date, no-date flag) of one episode. */
export function useEpisodeRecord(
  seriesId: number,
  ref: EpisodeRef,
): WatchRecord | undefined {
  return useMarkingStore(
    (state) => state.series[seriesId]?.view.watched[codeOf(ref)],
  );
}

export function useSeriesProgress(
  seriesId: number,
): SeriesProgress | undefined {
  const view = useSeriesView(seriesId);
  return useMemo(() => (view ? seriesProgress(view) : undefined), [view]);
}

/** Next up (`null`: everything aired is watched or skipped). */
export function useNextEpisode(
  seriesId: number,
): EpisodeRef | null | undefined {
  const view = useSeriesView(seriesId);
  return useMemo(() => (view ? nextEpisode(view) : undefined), [view]);
}

/**
 * The views of these items' shows (`undefined` until a show is seeded), in
 * their order: what a lane's live items (`liveUpNext`, `liveCatchingUp`,
 * `liveAlmostDone`) are read from. Shallow, so a mark on another show
 * leaves the lane and its render alone.
 */
export function useSeriesViews(
  items: ReadonlyArray<Readonly<{ seriesId: number }>>,
): ReadonlyArray<SeriesBase | undefined> {
  return useMarkingStore(
    useShallow((state) =>
      items.map((item) => state.series[item.seriesId]?.view),
    ),
  );
}

/**
 * Up next items (`GET /me/overview`) as the store has their shows now
 * (`liveUpNext`): a mark made anywhere in the tab moves an item on at once,
 * an Undo moves it back, and a show with nothing aired left drops out. The
 * server items until a show is seeded (the store is empty during SSR and
 * hydration, so the HTML matches).
 */
export function useLiveUpNext(
  items: ReadonlyArray<UpNextItem>,
): ReadonlyArray<UpNextItem> {
  const views = useSeriesViews(items);
  const setAside = useSetAsideShows(items);
  return useMemo(
    () =>
      items.flatMap((item, index) => {
        // stopped here, or waiting for the full season
        // (B): it leaves (the next show takes its place)
        if (setAside.has(item.seriesId)) {
          return [];
        }
        const live = liveUpNext(item, views[index]);
        return live ? [live] : [];
      }),
    [items, setAside, views],
  );
}

/** The binge days this tab has read for these shows, as one stable string */
const knownBingesOf = (items: ReadonlyArray<Readonly<{ seriesId: number }>>) =>
  items.map((item) => knownBinge(item.seriesId)?.season ?? '').join(',');

/**
 * The shows of these items this tab set aside: stopped (Q),
 * snoozed until a date still to come (`isSnoozed`; one that ran out counts as
 * watching again), or waiting for the full season (B, `setAsideByWait`, with the binge day
 * its Remote read). Every "watch this now" lane folds them out with this
 * one rule, as the next load leaves them out.
 */
export function useSetAsideShows(
  items: ReadonlyArray<Readonly<{ seriesId: number }>>,
): ReadonlySet<number> {
  const views = useSeriesViews(items);
  const stopped = useStoppedShows();
  const known = useSyncExternalStore(
    subscribeCachedJson,
    () => knownBingesOf(items),
    () => '',
  );
  // `known` changes when a binge day lands: the rule reads it below
  // biome-ignore lint/correctness/useExhaustiveDependencies: see above
  return useMemo(() => {
    const now = Date.now();
    return new Set(
      items.flatMap((item, index) =>
        stopped[item.seriesId] === true ||
        isSnoozed(views[index]?.prefs, now) ||
        setAsideByWait(views[index], knownBinge(item.seriesId))
          ? [item.seriesId]
          : [],
      ),
    );
  }, [stopped, items, known, views]);
}

/**
 * Where the show is stopped (`stoppedPlace`), while it is here: the Remote's
 * Q line and the hero's tail. Read as one string, so the object is new only
 * when the place is.
 */
export function useStoppedPlace(seriesId: number): StoppedAt | null {
  const key = useMarkingStore((state) => {
    const view = state.series[seriesId]?.view;
    const place = view
      ? stoppedPlace(view, isStoppedHere(state, seriesId))
      : null;
    return place ? `${place.code}|${place.at}` : null;
  });
  return useMemo(() => {
    if (key === null) return null;
    const [code = '', at = '0'] = key.split('|');
    return { at: Number(at), code };
  }, [key]);
}

/** Shows this tab stopped (`true`) or is watching again (`false`) */
export function useStoppedShows(): Readonly<Record<number, boolean>> {
  return useMarkingStore((state) => state.stopped);
}

/** "7:1,9:0": each seeded show with prefs and whether it is snoozed now */
const snoozedKeyOf = (state: MarkingStore) => {
  const now = Date.now();
  return Object.entries(state.series)
    .flatMap(([id, entry]) =>
      entry?.view.prefs
        ? [`${id}:${isSnoozed(entry.view.prefs, now) ? 1 : 0}`]
        : [],
    )
    .join(',');
};

/**
 * The seeded shows' snoozes (`isSnoozed`): true while snoozed, false once
 * not (Back to watching, a stop, an Undo); absent while unseeded. Read as one
 * string, so the record is new only when a snooze changes.
 */
export function useSnoozedShows(): Readonly<Record<number, boolean>> {
  const key = useMarkingStore(snoozedKeyOf);
  return useMemo(
    () =>
      Object.fromEntries(
        key
          ? key.split(',').map((pair) => {
              const [id = '', on] = pair.split(':');
              return [Number(id), on === '1'];
            })
          : [],
      ),
    [key],
  );
}

/** Favourite / watchlist state: `null` signed out or unknown. */
export function useListStatus(seriesId: number): ListStatus | null | undefined {
  return useMarkingStore((state) => {
    const entry = state.series[seriesId];
    return entry ? entry.view.status : undefined;
  });
}

/**
 * Signed in? From the display cookie: `undefined` on the server and during
 * hydration (so cached HTML is the same for everyone), then a boolean.
 */
export function useIsSignedIn(): boolean | undefined {
  return useSyncExternalStore<boolean | undefined>(
    subscribeToSignedIn,
    readSignedIn,
    () => undefined,
  );
}

/** The library route's 401 for an account that no longer exists (`AccountGone`). */
const isAccountGone = async (response: Response): Promise<boolean> => {
  try {
    const body: unknown = await response.json();
    return (
      typeof body === 'object' &&
      body !== null &&
      'error' in body &&
      body.error === ACCOUNT_GONE
    );
  } catch {
    return false;
  }
};

const loadLibrary = async (store: MarkingStoreApi) => {
  store.getState().setLibrary({ status: 'loading' });
  try {
    const response = await fetch('/api/me/library-ids', {
      credentials: 'same-origin',
    });
    if (response.status === 401) {
      if (await isAccountGone(response)) {
        forgetViewer();
      }
      store.getState().setLibrary({ status: 'signed-out' });
      return;
    }
    // a failed answer, or one that is no library: as a failed read
    const ids = await readAs(Promise.resolve(response), LibraryIdsSchema);
    if (!ids) {
      throw new Error(`library-ids ${response.status}`);
    }
    store.getState().setLibrary({ ids, status: 'ready' });
  } catch {
    store.getState().setLibrary({ status: 'error' });
  }
};

/**
 * Loads the viewer's library once per tab, after hydration (or marks it
 * signed out). "Signed in?" is read inside the effect, not subscribed to:
 * its server snapshot is `undefined`, so a subscription would re-render every
 * tile of a page once after hydration. A failed load is tried again by the
 * next view that needs the ids (views mounting together share one read,
 * `loading`), never on a timer.
 */
function useLoadLibrary(store: MarkingStoreApi) {
  useEffect(() => {
    const { status } = store.getState().library;
    if (status !== 'idle' && status !== 'error') {
      return;
    }
    if (!readSignedIn()) {
      store.getState().setLibrary({ status: 'signed-out' });
      return;
    }
    void loadLibrary(store);
  }, [store]);
}

/**
 * Loads the viewer's library ids without subscribing to them: for a view
 * whose children read them, so a mark doesn't re-render the whole view.
 */
export function useLoadLibraryIds(): void {
  useLoadLibrary(useMarkingStoreApi());
}

/**
 * One answer from the viewer's library (a primitive: "is 7 watched?", a
 * relation), re-rendering only when that answer changes. `fallback`
 * until the library is known, signed out, and on the server and during
 * hydration: the ids load in the browser, and a boundary that hydrates late
 * must not draw them yet, or it would not match the cached HTML (hydration
 * mismatch).
 *
 * @example
 * const watched = useLibrarySelect((ids) => librarySets(ids).watched.has(id), false);
 */
export function useLibrarySelect<T>(
  select: (ids: LibraryIds) => T,
  fallback: T,
): T {
  const store = useMarkingStoreApi();
  const answer = useSyncExternalStore(
    store.subscribe,
    () => {
      const library = store.getState().library;
      return library.status === 'ready' ? select(library.ids) : fallback;
    },
    () => fallback,
  );
  useLoadLibrary(store);
  return answer;
}

/**
 * A profile's episode count as this tab has it: the server's `count`, plus
 * the episodes this tab saved since that count arrived when the profile is
 * the viewer's own (`episodesSaved`), so the sidebar moves with a mark on
 * the same screen. A new `count` (a fresh render) starts over.
 */
export function useOwnEpisodeCount(username: string, count: number): number {
  const saved = useMarkingStore((state) => state.episodesSaved);
  const [since, setSince] = useState(() => ({ count, saved }));
  if (since.count !== count) {
    setSince({ count, saved });
  }
  const added = saved - since.saved;
  if (added === 0 || typeof document === 'undefined') {
    return count;
  }
  return readDisplayUsername(document.cookie) === username
    ? Math.max(0, count + added)
    : count;
}

/**
 * `items` without the series the viewer already has (`isNewToViewer`):
 * what a "start something new" pick may offer. Everything until the library
 * is known (the server, hydration, signed out), so cached HTML matches.
 */
export function useNewToViewer<T extends Readonly<{ id: number }>>(
  items: ReadonlyArray<T>,
): ReadonlyArray<T> {
  // a primitive answer ("1,4"), so only a change of what stays re-renders
  const kept = useLibrarySelect<string | null>(
    (ids) =>
      items
        .filter((item) => isNewToViewer(ids, item.id))
        .map((item) => item.id)
        .join(','),
    null,
  );
  return useMemo(() => {
    if (kept === null) {
      return items;
    }
    const ids = new Set(kept.split(',').map(Number));
    return items.filter((item) => ids.has(item.id));
  }, [items, kept]);
}

/**
 * For a page the server rendered signed out (the 401) while this browser
 * still shows a viewer: loads the library again, whose `AccountGone` answer
 * makes the browser forget an account deleted elsewhere (`forgetViewer`).
 * Signed out, nothing runs.
 */
export function useRecheckViewer(): void {
  const store = useMarkingStoreApi();
  useEffect(() => {
    if (readSignedIn()) {
      void loadLibrary(store);
    }
  }, [store]);
}

/**
 * Seeds a show the page didn't (the Remote on a tile): fetches its marking
 * state once when `enabled` and signed in (`ensureSeries`, shared with the
 * hover warm-up of `useShowActions().prepare`). Returns the view when ready.
 */
export function useEnsureSeries(
  seriesId: number,
  enabled: boolean,
): SeriesBase | undefined {
  const store = useMarkingStoreApi();
  const view = useSeriesView(seriesId);
  const signedIn = useIsSignedIn();
  useEffect(() => {
    if (enabled && signedIn) {
      void ensureSeries(store, seriesId);
    }
  }, [enabled, seriesId, signedIn, store]);
  return view;
}
