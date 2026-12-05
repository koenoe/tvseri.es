/**
 * `GET /me/series-states?ids=` (the marking control's read), as the API's
 * route answers it (`apps/api/src/lib/seriesStates.ts`): a state per asked
 * id, keyed by the id as a string, shaped by `SeriesViewerState`.
 *
 * - The show rig's viewers (`alex`, `nina`…; `signInAs`): from the viewer's
 *   copy of the stub, by the API's own rules: its lists (`listStateOf`, as
 *   `libraryIds`), a started show's watchlist entry parked, and the state
 *   (`seriesViewerState`). Shows the stub can't mark are new or the
 *   watchlist, from the lists.
 * - Home's invented member (`--auth home`): every state on the spotlight,
 *   from the member's library (`fixtures/home/library.ts`) and the facts
 *   below.
 *
 * A spec that needs one state for any show answers it with `stubFault`
 * (`mode: 'answer'`, `e2e/helpers/seriesStates.ts`).
 */
import {
  type SeriesStates,
  SeriesStatesQuerySchema,
  type SeriesViewerState,
} from '@tvseri.es/schemas';
import { isOver, listStateOf, seriesViewerState } from '@tvseri.es/utils';
import * as v from 'valibot';

import { TRENDING } from '../../fixtures/home/core.ts';
import { MEMBER_LIBRARY } from '../../fixtures/home/library.ts';
import { viewerFromAuthorization } from '../../fixtures/home/viewer.ts';
import type { StubRoute } from '../types.ts';
import {
  catalogueShow,
  episodesOf,
  findShow,
  lastAndNext,
  type StubShow,
  seasonNumbers,
} from './show/catalog.ts';
import { fail, isResponse, ok, requireViewer } from './show/http.ts';
import { progressIn } from './show/placement.ts';
import { profileStubShow } from './show/profile-shows.ts';
import { type UserState, userState } from './show/store.ts';

const markable = (id: number): StubShow | undefined =>
  findShow(id) ?? catalogueShow(id) ?? profileStubShow(id);

function stateOf(state: UserState, id: number): SeriesViewerState {
  const listed = state.watchlist.has(id);
  const show = markable(id);
  if (!show) {
    return { onWatchlist: listed, state: listed ? 'watchlist' : 'new' };
  }
  const progress = progressIn(state, show);
  const list = listStateOf(progress);
  const { next } = lastAndNext(show);
  return seriesViewerState({
    finished: list === 'watched',
    inProgress: list === 'in_progress',
    // the API parks a started show's watchlist entry, and no read counts it
    onWatchlist: listed && !progress.started,
    series: {
      nextAirDate: next?.airDate,
      over: isOver({ nextEpisodeToAir: next, status: show.status }),
      progress: () => progress,
      seasons: seasonNumbers(show).map((seasonNumber) => ({
        episodeCount: episodesOf(show, seasonNumber).length,
        seasonNumber,
      })),
    },
    // the stub keeps no Up to date list: caught up is Finished's, and the
    // rule says which by `over`
    upToDate: false,
  });
}

const trendingId = (title: string) =>
  TRENDING.find((show) => show.title === title)?.id ?? 0;

/** Home's member: the facts behind the library's in-progress and watched shows */
const MEMBER_FACTS: ReadonlyMap<number, SeriesViewerState> = new Map([
  [
    trendingId('Task'),
    {
      next: { episodeNumber: 4, seasonNumber: 1 },
      onWatchlist: false,
      seasonTotal: 7,
      seasonWatched: 3,
      state: 'watching',
    },
  ],
  [
    trendingId('Black Mirror'),
    {
      next: { episodeNumber: 4, seasonNumber: 2 },
      onWatchlist: false,
      seasonTotal: 15,
      seasonWatched: 3,
      state: 'watching',
    },
  ],
  [
    trendingId('The Pitt'),
    { nextAirDate: '2026-11-19', onWatchlist: false, state: 'up-to-date' },
  ],
]);

function memberStateOf(id: number): SeriesViewerState {
  const fact = MEMBER_FACTS.get(id);
  if (fact) {
    return fact;
  }
  const onWatchlist = MEMBER_LIBRARY.watchlist.includes(id);
  if (MEMBER_LIBRARY.watched.includes(id)) {
    return { onWatchlist, state: 'finished' };
  }
  if (MEMBER_LIBRARY.inProgress.includes(id)) {
    // the show's facts are not read: Continue with no episode
    return { onWatchlist, state: 'watching' };
  }
  return { onWatchlist, state: onWatchlist ? 'watchlist' : 'new' };
}

export const routes: readonly StubRoute[] = [
  {
    handle: ({ headers, query }) => {
      const home = viewerFromAuthorization(headers.authorization);
      const viewer = home ? null : requireViewer(headers);
      if (viewer && isResponse(viewer)) {
        return viewer;
      }
      const parsed = v.safeParse(SeriesStatesQuerySchema, {
        ids: query.get('ids') ?? '',
      });
      if (!parsed.success) {
        return fail(400, 'Invalid ids');
      }
      const state = viewer ? userState(viewer.id) : undefined;
      const states: Record<string, SeriesViewerState> = {};
      for (const id of parsed.output.ids) {
        states[String(id)] =
          home?.key === 'member'
            ? memberStateOf(id)
            : state
              ? stateOf(state, id)
              : { onWatchlist: false, state: 'new' };
      }
      return ok({ states } satisfies SeriesStates);
    },
    path: '/me/series-states',
  },
];
