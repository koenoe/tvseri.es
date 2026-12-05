'use client';

import type { AiringBinge, StoppedAt, WaitSeason } from '@tvseri.es/schemas';
import { isSnoozed } from '@tvseri.es/utils';
import { createContext, type ReactNode, use, useMemo } from 'react';
import {
  useEnsureSeries,
  useNextEpisode,
  useStoppedPlace,
} from '@/lib/marking/hooks';
import { useMarkingStore } from '@/lib/marking/MarkingProvider';
import { caughtUpOf } from '@/lib/marking/progress';
import { isStoppedHere, placeToStop } from '@/lib/marking/stop';
import type { MarkingStore } from '@/lib/marking/store';
import { useListToggle } from '@/lib/marking/toggles';
import useMarking from '@/lib/marking/useMarking';

import type { EpisodeRef, ListStatus, MarkingList } from './types';

/**
 * The Remote's seam to the marking core (`lib/marking`): everything the Remote reads or changes about a show. The core
 * owns optimism, every toast (the mark with Undo, errors, the sign-in prompt
 * when signed out) and the API; the Remote never toasts.
 */
export type RemoteMarking = Readonly<{
  /**
   * Caught up: Finished (the series is over) or Up to date, by the one rule
   * (`caughtUpOf`); null while something aired is open or the show is
   * unseeded
   */
  caughtUp: 'finished' | 'up-to-date' | null;
  /** Next up; null when nothing is left to mark; undefined while unknown (unseeded). */
  nextEpisode: EpisodeRef | null | undefined;
  /** The lists; null while unknown (signed out). */
  status: ListStatus | null;
  /** A list toggle still waiting for the server (the key's pending ring). */
  listPending: Readonly<Record<MarkingList, boolean>>;
  /** Marks Next up, Just now. Resolves at once on a seeded show, else when the server answered. */
  markNext: () => Promise<unknown>;
  toggleList: (list: MarkingList) => void;
  /** Stopped or snoozed as the store has it (Q and S) */
  stop: RemoteStop;
  /** Q: stop (`true`; the toast names the show) or Watching again */
  setStopped: (title: string, value: boolean) => void;
  /**
   * S: snooze (`true`; the Paused lane's snooze, its toast says when it is
   * back, with Undo) or Back to watching
   */
  setSnoozed: (title: string, value: boolean) => void;
  /** Wait for the full season, as the store has it (B) */
  wait: RemoteWait;
  /** B: wait for the binge season (or stop), the toast says when it is back */
  setWait: (binge: AiringBinge, title: string, value: boolean) => void;
}>;

/** Wait for the full season as the Remote's B reads it */
export type RemoteWait = Readonly<{
  /** The stored wait; undefined while the viewer's prefs load */
  stored: WaitSeason | null | undefined;
  /** The viewer's prefs didn't load (the status read failed): B can't say */
  unavailable: boolean;
  /** The write is on its way */
  pending: boolean;
}>;

/** Stopped and snoozed as the Remote's Q and S read them */
export type RemoteStop = Readonly<{
  /** undefined while the viewer's prefs load */
  stopped: boolean | undefined;
  /** When the snooze runs out, while the show is snoozed (`isSnoozed`) */
  snoozedUntil: number | null;
  /** Where it stopped, while it is */
  place: StoppedAt | null;
  /** The place a stop keeps: the last regular watch; null with none */
  keep: string | null;
  /** The viewer's prefs didn't load: Q can't say */
  unavailable: boolean;
  /** A `paused` write (a stop, a snooze or their end) is on its way */
  pending: boolean;
}>;

/** A hook, called by the Remote's keys while it is open, with the show's id. */
export type UseRemoteMarking = (seriesId: number) => RemoteMarking;

const RemoteMarkingContext = createContext<UseRemoteMarking | null>(null);

/**
 * Injects another adapter (the style guide's and the tests' fakes). `value`
 * must be a stable, module-level hook.
 */
export function RemoteMarkingProvider({
  children,
  value,
}: Readonly<{ children: ReactNode; value: UseRemoteMarking }>) {
  return <RemoteMarkingContext value={value}>{children}</RemoteMarkingContext>;
}

const waitPendingOf = (seriesId: number) => (state: MarkingStore) =>
  Boolean(
    state.series[seriesId]?.pending.some(
      ({ op }) => op.kind === 'prefs' && op.patch.waitSeason !== undefined,
    ),
  );

const waitOf = (seriesId: number) => (state: MarkingStore) => {
  const view = state.series[seriesId]?.view;
  return view?.prefs ? (view.prefs.waitSeason ?? null) : undefined;
};

/** Seeded, but without the viewer's prefs: their read failed */
const prefsFailedOf = (seriesId: number) => (state: MarkingStore) => {
  const view = state.series[seriesId]?.view;
  return view !== undefined && (view.unavailable === true || !view.prefs);
};

const stopPendingOf = (seriesId: number) => (state: MarkingStore) =>
  Boolean(
    state.series[seriesId]?.pending.some(
      ({ op }) => op.kind === 'prefs' && op.patch.paused !== undefined,
    ),
  );

/** Stopped here; undefined until the show's prefs are seeded */
const stoppedOf = (seriesId: number) => (state: MarkingStore) =>
  state.series[seriesId]?.view.prefs
    ? isStoppedHere(state, seriesId)
    : state.stopped[seriesId];

/** Finished or Up to date once caught up; null unseeded or with marks unknown */
const caughtUpIn = (seriesId: number) => (state: MarkingStore) => {
  const view = state.series[seriesId]?.view;
  return view && !view.unavailable ? caughtUpOf(view) : null;
};

/** The snooze's end while it holds, else null */
const snoozedUntilOf = (seriesId: number) => (state: MarkingStore) => {
  const prefs = state.series[seriesId]?.view.prefs;
  return isSnoozed(prefs, Date.now()) ? (prefs?.snoozedUntil ?? null) : null;
};

/** The place a stop keeps, as its code (a string: no new object per read) */
const keepOf = (seriesId: number) => (state: MarkingStore) => {
  const view = state.series[seriesId]?.view;
  return view ? (placeToStop(view, 0)?.code ?? null) : null;
};

const listPendingOf =
  (seriesId: number, list: MarkingList) => (state: MarkingStore) =>
    Boolean(
      state.series[seriesId]?.pending.some(
        ({ op }) => op.kind === 'list' && op.list === list,
      ),
    );

/** The marking core behind the seam. */
const useCoreMarking: UseRemoteMarking = (seriesId) => {
  const marking = useMarking();
  // a tile's show may not be seeded: fetched once, when the Remote opens
  useEnsureSeries(seriesId, true);
  const nextEpisode = useNextEpisode(seriesId);
  const caughtUp = useMarkingStore(caughtUpIn(seriesId));
  // the core's toggle: seeded status, else the library ids
  const favorites = useListToggle(seriesId, 'favorites');
  const watchlist = useListToggle(seriesId, 'watchlist');
  const favoritesPending = useMarkingStore(
    listPendingOf(seriesId, 'favorites'),
  );
  const watchlistPending = useMarkingStore(
    listPendingOf(seriesId, 'watchlist'),
  );
  const stored = useMarkingStore(waitOf(seriesId));
  const unavailable = useMarkingStore(prefsFailedOf(seriesId));
  const waitPending = useMarkingStore(waitPendingOf(seriesId));
  const wait = useMemo<RemoteWait>(
    () => ({ pending: waitPending, stored, unavailable }),
    [stored, unavailable, waitPending],
  );
  const stopped = useMarkingStore(stoppedOf(seriesId));
  const keep = useMarkingStore(keepOf(seriesId));
  const place = useStoppedPlace(seriesId);
  const stopPending = useMarkingStore(stopPendingOf(seriesId));
  const snoozedUntil = useMarkingStore(snoozedUntilOf(seriesId));
  const stop = useMemo<RemoteStop>(
    () => ({
      keep,
      pending: stopPending,
      place,
      snoozedUntil,
      stopped,
      unavailable,
    }),
    [keep, place, snoozedUntil, stopPending, stopped, unavailable],
  );
  const status = useMemo<ListStatus>(
    () => ({ isFavorited: favorites.isOn, isWatchlisted: watchlist.isOn }),
    [favorites.isOn, watchlist.isOn],
  );
  const toggleFavorites = favorites.toggle;
  const toggleWatchlist = watchlist.toggle;
  return useMemo(
    () => ({
      caughtUp,
      listPending: { favorites: favoritesPending, watchlist: watchlistPending },
      markNext: () => marking.markNext(seriesId),
      nextEpisode,
      setSnoozed: (title: string, value: boolean) => {
        void (value
          ? marking.snooze(seriesId, title)
          : marking.resume(seriesId));
      },
      setStopped: (title: string, value: boolean) => {
        void (value ? marking.stop(seriesId, title) : marking.resume(seriesId));
      },
      setWait: (airing: AiringBinge, title: string, value: boolean) => {
        void marking.setWait(seriesId, title, airing, value);
      },
      status,
      stop,
      toggleList: (list: MarkingList) =>
        list === 'favorites' ? toggleFavorites() : toggleWatchlist(),
      wait,
    }),
    [
      caughtUp,
      stop,
      favoritesPending,
      marking,
      nextEpisode,
      seriesId,
      status,
      toggleFavorites,
      toggleWatchlist,
      wait,
      watchlistPending,
    ],
  );
};

/** The adapter for one show: the injected one, else the marking core. */
export function useRemoteMarking(seriesId: number): RemoteMarking {
  const useAdapter = use(RemoteMarkingContext) ?? useCoreMarking;
  return useAdapter(seriesId);
}
