import type {
  EpisodeRef,
  LibraryIds,
  SeriesViewerState,
} from '@tvseri.es/schemas';
import { episodePosition, seriesViewerState } from '@tvseri.es/utils';

import { librarySets } from './librarySets';
import { placementOf, progressOf, withParkedWatchlist } from './progress';
import { withServerSeason } from './serverSeason';
import type { SeriesBase } from './types';

/*
 * Plain (no 'use client'): the server's loader maps the API's answer with it
 * and the controls derive their live state with it.
 */

/**
 * What the marking controls draw for one series (`MarkControl`,
 * `WatchlistToggle`): the viewer's state, reduced to what a control shows.
 * `onWatchlist` is the watchlist entry the API reads, kept in every state;
 * a started show's entry is parked (`withParkedWatchlist`), so it is off.
 */
export type ControlState = Readonly<
  | { kind: 'new'; onWatchlist: boolean }
  | { kind: 'watchlist'; onWatchlist: boolean }
  | {
      kind: 'watching';
      /** the episode Continue opens; null when the show's facts couldn't be read */
      next: EpisodeRef | null;
      episodeNumbers?: ReadonlyArray<number>;
      onWatchlist: boolean;
      seasonTotal: number | null;
      seasonWatched: number | null;
    }
  | {
      kind: 'up-to-date';
      /** `YYYY-MM-DD`, when the next episode has a date */
      nextAirDate: string | null;
      onWatchlist: boolean;
    }
  | { kind: 'finished'; onWatchlist: boolean }
>;

/** Every control's state on a page, by series id */
export type ControlStates = Readonly<Record<number, ControlState>>;

/**
 * The page's one read: the states, or `null` signed out (the static pair,
 * no read made)
 */
export type ControlStatesRead = Promise<ControlStates | null>;

/** New to you: the pair (also every id the read failed for) */
export const NEW_TO_YOU: ControlState = { kind: 'new', onWatchlist: false };

/** One series' state from `GET /me/series-states` */
export function toControlState(state: SeriesViewerState): ControlState {
  const { onWatchlist } = state;
  switch (state.state) {
    case 'new':
      // a listed series that isn't started is on the watchlist
      return onWatchlist
        ? { kind: 'watchlist', onWatchlist }
        : { kind: 'new', onWatchlist };
    case 'watchlist':
      return { kind: 'watchlist', onWatchlist: true };
    case 'watching':
      return {
        kind: 'watching',
        next: state.next ?? null,
        ...(state.episodeNumbers && { episodeNumbers: state.episodeNumbers }),
        onWatchlist,
        seasonTotal: state.next ? (state.seasonTotal ?? null) : null,
        seasonWatched: state.next ? (state.seasonWatched ?? null) : null,
      };
    case 'up-to-date':
      return {
        kind: 'up-to-date',
        nextAirDate: state.nextAirDate ?? null,
        onWatchlist,
      };
    case 'finished':
      return { kind: 'finished', onWatchlist };
  }
}

/** The watchlist-only control's answer: on the watchlist */
export const isOnWatchlist = (state: ControlState): boolean =>
  state.kind === 'watchlist' || state.onWatchlist;

/** A state as a string: one primitive for store selectors, and for equality */
export const controlKey = (state: ControlState): string =>
  JSON.stringify(state);

/** The coarse place the library ids give a series */
type Membership = 'new' | 'watchlist' | 'watching' | 'done';

const membershipOf = (state: ControlState): Membership =>
  state.kind === 'up-to-date' || state.kind === 'finished'
    ? 'done'
    : state.kind;

function membershipIn(ids: LibraryIds, seriesId: number): Membership {
  const sets = librarySets(ids);
  if (sets.watched.has(seriesId)) {
    return 'done';
  }
  if (sets.inProgress.has(seriesId)) {
    return 'watching';
  }
  return sets.watchlist.has(seriesId) ? 'watchlist' : 'new';
}

/**
 * What the streamed state proves of its next episode's season: it aired up
 * to that episode, and the season has the count it said
 */
function withStreamedSeason(
  view: SeriesBase,
  streamed: ControlState,
): SeriesBase {
  if (streamed.kind !== 'watching' || !streamed.next) {
    return view;
  }
  const { episodeNumber, seasonNumber } = streamed.next;
  const season = view.seasons.find(
    (candidate) => candidate.seasonNumber === seasonNumber,
  );
  return withServerSeason(view, {
    airedCount: episodePosition(
      streamed.episodeNumbers ? streamed : (season ?? {}),
      episodeNumber,
    ),
    episodeCount: streamed.seasonTotal ?? 0,
    episodeNumbers: streamed.episodeNumbers,
    seasonNumber,
  });
}

/**
 * The state the tab's marks give a seeded show, by the API's rules: its
 * lists (`placementOf`), its watchlist entry parked once a regular episode
 * is watched (`withParkedWatchlist`) and the viewer's state
 * (`seriesViewerState`). Null when the API can't place it (started, nothing
 * aired): it keeps the lists, and the control the server's state.
 */
function stateOfView(
  view: SeriesBase,
  streamed: ControlState,
): ControlState | null {
  const seen = withStreamedSeason(view, streamed);
  const placement = placementOf(seen);
  if (!placement) {
    return null;
  }
  const listed = withParkedWatchlist(view).status?.isWatchlisted;
  return toControlState(
    seriesViewerState({
      ...placement,
      onWatchlist: listed ?? streamed.onWatchlist,
      series: {
        // TMDB's next episode isn't in the store: the server's date stands
        nextAirDate:
          streamed.kind === 'up-to-date' ? streamed.nextAirDate : null,
        over: view.over,
        progress: () => progressOf(seen),
        seasons: seen.seasons,
      },
      // the list says Up to date, facts or not, until a write places it again
      upToDate:
        placement.upToDate ||
        (placement.finished && streamed.kind === 'up-to-date'),
    }),
  );
}

/**
 * The control's state now: the server's (`streamed`) until this tab knows
 * better. A seeded show (the store's `view`: a press, a hover warm-up, a
 * mark anywhere in the tab) decides by the API's rules, with what the
 * server's state proves (its next episode aired, its season's count, the
 * next air date) kept, so a warm-up that agrees returns `streamed` itself
 * and never redraws a control. Without a view, the library ids can only
 * move a series between new and the watchlist (a list press); for the rest
 * the server knows more.
 */
export function liveControlState(
  streamed: ControlState,
  view: SeriesBase | undefined,
  library: LibraryIds | null,
  seriesId: number,
): ControlState {
  if (view && !view.unavailable) {
    const live = stateOfView(view, streamed);
    return live === null || controlKey(live) === controlKey(streamed)
      ? streamed
      : live;
  }
  if (!library) {
    return streamed;
  }
  const membership = membershipIn(library, seriesId);
  const listOnly = (place: Membership) =>
    place === 'new' || place === 'watchlist';
  if (
    membership === membershipOf(streamed) ||
    !listOnly(membership) ||
    !listOnly(membershipOf(streamed))
  ) {
    return streamed;
  }
  const onWatchlist = membership === 'watchlist';
  return { kind: membership, onWatchlist };
}
