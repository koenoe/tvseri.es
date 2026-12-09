import {
  type CreateListItem,
  isLibrarySortOf,
  LIBRARY_SHELVES,
  LibraryQuerySchema,
  type LibraryShelf,
  type LibrarySort,
  librarySortsOf,
  type PausedChoice,
  type SeriesPrefs,
  type SeriesStatus,
} from '@tvseri.es/schemas';
import {
  type LibraryLetter,
  LibraryQueryError,
  queryShelf,
  shelfCounts,
} from '@tvseri.es/utils';
import * as v from 'valibot';

import type { StubRequest, StubResponse, StubRoute } from '../types.ts';
import { seriesPrefs, userState } from './show/store.ts';
import { writeStateOf } from './show/viewerState.ts';
import { fail, ok, viewerIdOf } from './user-profile/http.ts';
import { isOutageId } from './user-profile/outage.ts';
import { circlePeople } from './user-profile/pages-circle.ts';
import {
  historyItems,
  statsDaily,
  statsYears,
  UNDATED,
} from './user-profile/pages-diary.ts';
import {
  addToList,
  entriesOf,
  libraryIdsOf,
  progressFractions,
  removeFromList,
  setPaused,
  snoozeOf,
  stoppedPlaceOf,
  toLibraryItem,
  waitingOf,
} from './user-profile/pages-library.ts';
import { type PersonName, personById } from './user-profile/people.ts';

/** A person's answer for a show as the API stores it: a stop, a running snooze, or none */
const pausedOf = (
  name: PersonName,
  id: number,
  stoppedAt: number | null,
): Pick<SeriesPrefs, 'paused' | 'pausedAt' | 'snoozedUntil'> => {
  if (stoppedAt !== null) {
    return { paused: 'stop', pausedAt: stoppedAt, snoozedUntil: null };
  }
  const snooze = snoozeOf(name, id);
  return snooze
    ? { paused: 'snooze', pausedAt: snooze.at, snoozedUntil: snooze.until }
    : { paused: null, pausedAt: null, snoozedUntil: null };
};

/**
 * The profile sub-pages: Library, History's month index and Circle, with the
 * API's own shared logic (`@tvseri.es/utils` `queryShelf`). Sorts after `__outage.ts` (outage profiles fail their one
 * read there first) and before `__profile.ts`. Only the profile fixtures'
 * people are answered here; anyone else passes on.
 *
 * Writes (list adds and removes, Stopped and Watching again) update this test's
 * Library and then pass on, so the fixture that answered before still
 * answers.
 */

const nameOf = (id: string | undefined): PersonName | null => {
  if (isOutageId(id)) {
    return 'juno';
  }
  const person = id ? personById(id) : undefined;
  return person ? (person.user.username as PersonName) : null;
};

const viewerOf = (request: StubRequest): PersonName | null =>
  nameOf(viewerIdOf(request.headers) ?? undefined);

/** `user()` + `requireAuth()`: the profile's people only, 401 signed out */
const signedIn = (
  request: StubRequest,
  handle: (owner: PersonName, viewer: PersonName | null) => StubResponse,
): StubResponse | undefined => {
  const owner = nameOf(request.params.id);
  if (!owner) {
    return undefined;
  }
  if (!request.headers.authorization) {
    return fail(401, 'Authentication required');
  }
  return handle(owner, viewerOf(request));
};

/** The shows a mark watches a regular episode of: a special alone ends nothing */
const newWatchingOf = ({
  body,
  params,
}: StubRequest): ReadonlyArray<number> => {
  if (params.sid !== undefined) {
    return params.n === '0' ? [] : [Number(params.sid)];
  }
  const items = Array.isArray(body) ? (body as ReadonlyArray<unknown>) : [];
  return [
    ...new Set(
      items.flatMap((item) => {
        const { episode, tvSeries } = (item ?? {}) as {
          episode?: { seasonNumber?: unknown };
          tvSeries?: { id?: unknown };
        };
        const season = episode?.seasonNumber;
        return typeof season === 'number' &&
          season > 0 &&
          typeof tvSeries?.id === 'number'
          ? [tvSeries.id]
          : [];
      }),
    ),
  ];
};

/** Only the token's own id may write (`requireIsMe`) */
const ownWrite = (
  request: StubRequest,
  handle: (owner: PersonName) => StubResponse | undefined,
): StubResponse | undefined => {
  const owner = nameOf(request.params.id);
  if (!owner || isOutageId(request.params.id)) {
    return undefined;
  }
  return viewerOf(request) === owner ? handle(owner) : undefined;
};

const isShelf = (value: string | undefined): value is LibraryShelf =>
  (LIBRARY_SHELVES as ReadonlyArray<string>).includes(value ?? '');

const shelfPage = (
  request: StubRequest,
  owner: PersonName,
  viewer: PersonName | null,
): StubResponse => {
  const shelf = request.params.shelf;
  if (!isShelf(shelf)) {
    return fail(404, 'Not found');
  }
  const parsed = v.safeParse(
    LibraryQuerySchema,
    Object.fromEntries(request.query),
  );
  if (!parsed.success) {
    return fail(400, parsed.issues[0]?.message ?? 'Invalid query');
  }
  const query = parsed.output;
  const isOwner = viewer === owner;
  if (query.with && isOwner) {
    return fail(400, 'with is for visitors');
  }
  if (query.filter && shelf !== 'watching') {
    return fail(400, 'filter is Watching’s only');
  }
  const filter = query.filter ?? null;
  const sort: LibrarySort = query.sort ?? librarySortsOf(shelf, filter)[0];
  if (!isLibrarySortOf(shelf, sort, filter)) {
    return fail(400, `${shelf} has no sort ${sort}`);
  }
  const entries = entriesOf(owner);
  try {
    const { watchingFilters, ...result } = queryShelf(entries, {
      before: query.before,
      cursor: query.cursor,
      filter: query.filter,
      from: query.from as LibraryLetter | undefined,
      limit: query.limit ?? 24,
      owner: isOwner,
      progress: sort === 'left' ? progressFractions(entries) : undefined,
      q: query.q || undefined,
      shelf,
      sort,
      viewer: !isOwner && viewer ? libraryIdsOf(viewer) : undefined,
      waiting: shelf === 'watching' ? waitingOf(owner) : undefined,
      with: query.with,
    });
    return ok({
      ...result,
      ...(watchingFilters && { watchingFilters }),
      items: result.items.map((entry) => toLibraryItem(owner, entry, shelf)),
    });
  } catch (error) {
    if (error instanceof LibraryQueryError) {
      return fail(400, error.message);
    }
    throw error;
  }
};

const isProfileYear = (year: string | undefined) => /^\d{4}$/.test(year ?? '');

export const routes: readonly StubRoute[] = [
  {
    handle: (request) =>
      // the same counts for owner and visitor
      signedIn(request, (owner) =>
        ok({
          counts: shelfCounts(entriesOf(owner)),
        }),
      ),
    path: '/user/:id/library',
  },
  {
    handle: (request) =>
      signedIn(request, (owner, viewer) => shelfPage(request, owner, viewer)),
    path: '/user/:id/library/:shelf',
  },

  {
    handle: (request) => {
      if (!request.headers.authorization) {
        return fail(401, 'Authentication required');
      }
      const viewer = viewerOf(request);
      return viewer ? ok(circlePeople(viewer)) : undefined;
    },
    path: '/me/circle/people',
  },

  // History: years with months and undated, and each year's days
  {
    handle: ({ params }) => {
      const owner = nameOf(params.id);
      return owner
        ? ok(statsYears(historyItems(owner), UNDATED[owner] ?? 0))
        : undefined;
    },
    path: '/user/:id/stats/years',
  },
  {
    handle: ({ params }) => {
      const owner = nameOf(params.id);
      return owner && isProfileYear(params.year)
        ? ok(statsDaily(historyItems(owner), Number(params.year)))
        : undefined;
    },
    path: '/user/:id/stats/:year/daily',
  },

  // Writes: this test's Library follows them, then they pass on
  {
    handle: (request) =>
      ownWrite(request, (owner) => {
        const list = request.params.list;
        const body = (request.body ?? {}) as Partial<CreateListItem>;
        if (list === 'favorites' || list === 'watchlist') {
          addToList(owner, list, body);
        }
        return undefined;
      }),
    method: 'POST',
    path: '/user/:id/list/:list',
  },
  {
    handle: (request) =>
      ownWrite(request, (owner) => {
        const list = request.params.list;
        const id = Number(request.params.itemId);
        if (
          list === 'favorites' ||
          list === 'watchlist' ||
          list === 'in_progress'
        ) {
          removeFromList(owner, list, id);
        }
        return undefined;
      }),
    method: 'DELETE',
    path: '/user/:id/list/:list/:itemId',
  },
  {
    // what the Remote reads for a show of the viewer's Library: its lists
    // and its stop come from the Library (`entriesOf`), as the API reads them
    handle: (request) => {
      const viewer = viewerOf(request);
      const id = Number(request.params.id);
      const entry = viewer
        ? entriesOf(viewer).find((candidate) => candidate.id === id)
        : undefined;
      if (!viewer || !entry || !request.headers.authorization) {
        return undefined;
      }
      // Skips and the first-tracking answer live where `PATCH /prefs` keeps
      // them (the show store); a stop is the Library's
      const marks = userState(viewerIdOf(request.headers) ?? '');
      const status = {
        isFavorited: entry.favouriteAt !== null,
        isWatchlisted: entry.watchlistAt !== null,
        prefs: {
          firstTrackingAnsweredAt: null,
          neverAskBefore: false,
          skipped: [],
          waitSeason: null,
          ...(marks && seriesPrefs(marks, id)),
          ...pausedOf(viewer, id, entry.stoppedAt),
          stoppedAt: stoppedPlaceOf(viewer, id),
        },
      } satisfies SeriesStatus;
      // `?include=state`: the show store's, which every write here reaches too
      return ok(
        marks && request.query.get('include') === 'state'
          ? { ...status, state: writeStateOf(marks, id, Date.now()) }
          : status,
      );
    },
    path: '/me/series/:id/status',
  },
  // New watching ends a stop or a snooze, as the API's (`afterWatching`):
  // a mark of a regular episode, not Undo putting marks back
  ...(
    [
      '/user/:id/watched/batch',
      '/user/:id/watched/series/:sid',
      '/user/:id/watched/series/:sid/season/:n',
    ] as const
  ).map(
    (path): StubRoute => ({
      handle: (request) =>
        ownWrite(request, (owner) => {
          if (request.query.get('restore') === 'true') {
            return undefined;
          }
          for (const id of newWatchingOf(request)) {
            setPaused(owner, id, 'keep');
          }
          return undefined;
        }),
      method: 'POST',
      path,
    }),
  ),
  {
    handle: (request) => {
      const viewer = viewerOf(request);
      if (!viewer || !request.headers.authorization) {
        return undefined;
      }
      const id = Number(request.params.id);
      const body = request.body as { paused?: PausedChoice | null } | null;
      if (body && 'paused' in body && Number.isSafeInteger(id)) {
        setPaused(viewer, id, body.paused ?? null);
      }
      return undefined;
    },
    method: 'PATCH',
    path: '/me/series/:id/prefs',
  },
];
