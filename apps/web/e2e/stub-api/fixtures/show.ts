/**
 * The show page's stub routes: The Bear (136315) plus three demo variants
 * (an airing copy, a long-runner, a show over 1,000 aired episodes), the
 * viewer routes behind marking, and the admin's image picker. Writes are
 * stateful in memory (`POST /__stub/reset` restores the seeds). Bodies are
 * shaped with `@tvseri.es/schemas` types; the rules mirror the API's routes
 * (`series.ts`, `me/`, `user/`, `admin.ts`, `dominant-color.ts`).
 *
 * Viewers are read from the Bearer token (see `show/http.ts`): `alex`
 * (regular user, partway through The Bear), `nina` (new, nothing tracked) and
 * `sam` (admin). Run `stub-auth` for tokens (README).
 */
import {
  type AiringBinge,
  type ListItem,
  type PreferredImages,
  WATCH_SOURCES,
  type WatchedItem,
  type WatchSource,
} from '@tvseri.es/schemas';

import { airingBingeOf, airingSeasonOf } from '@tvseri.es/utils';

import type { StubRequest, StubResponse, StubRoute } from '../types.ts';
import { hubShow } from './hub.ts';
import {
  backdropChoiceColour,
  catalogueShow,
  contentRating,
  episodesOf,
  findEpisode,
  findShow,
  imgPath,
  type StubShow,
  seasonNumbers,
  TODAY,
  toCredits,
  toEpisode,
  toEpisodeWithCredits,
  toImages,
  toKeywords,
  toRating,
  toRecommendations,
  toSeason,
  toSeasonRatings,
  toSeries,
  watchProviders,
} from './show/catalog.ts';
import {
  fail,
  isForeignViewer,
  isRecord,
  isResponse,
  ok,
  requireMe,
  requireViewer,
  toNumber,
  userExists,
} from './show/http.ts';
import {
  checkWatchedAt,
  clearSkipped,
  endPause,
  markSeason,
  markShow,
  parseMarkBody,
  patchPrefs,
  toProvider,
  unmark,
  watchedList,
} from './show/marking.ts';
import { libraryIds } from './show/placement.ts';
import { profileStubShow, withProfileLibrary } from './show/profile-shows.ts';
import {
  deletePreferred,
  episodeKey,
  getPreferred,
  reset,
  seriesPrefs,
  seriesWatched,
  setPreferred,
  setSeriesPrefs,
  toWatchedItem,
  userState,
  VIEWERS,
} from './show/store.ts';
import { writeStateOf } from './show/viewerState.ts';

const NOT_FOUND = fail(404, 'Not Found');

const showOf = (id: string | undefined): StubShow | null => {
  const number = toNumber(id);
  return (number === null ? undefined : findShow(number)) ?? null;
};

/** A show that has started airing (the mark routes 404 otherwise). */
const airedShowOf = (id: string | undefined): StubShow | null => {
  const number = toNumber(id);
  const show =
    showOf(id) ??
    (number === null
      ? undefined
      : (catalogueShow(number) ?? profileStubShow(number))) ??
    null;
  const first = show?.episodes[0];
  return show && first && first.airDate <= TODAY ? show : null;
};

/** Any series the stub knows, aired or not: what a batch write names by id */
const knownShowOf = (id: number): StubShow | null =>
  findShow(id) ?? catalogueShow(id) ?? profileStubShow(id) ?? null;

/**
 * An episode the catalogue doesn't list (Undo putting back one TMDB dropped):
 * no text, only the runtime the caller kept, as the API stores it
 */
const unlistedItem = (
  show: StubShow,
  episode: Readonly<{
    episodeNumber: number;
    runtime: number;
    seasonNumber: number;
  }>,
  userId: string,
  when: Readonly<{ dateUnknown?: true; watchedAt: number }>,
  provider: ReturnType<typeof toProvider>,
): WatchedItem => ({
  ...when,
  episodeAirDate: '',
  episodeNumber: episode.episodeNumber,
  episodeStillPath: null,
  episodeTitle: '',
  posterPath: imgPath(show.poster),
  runtime: episode.runtime,
  seasonNumber: episode.seasonNumber,
  seriesId: show.id,
  slug: show.slug,
  title: show.title,
  userId,
  ...(provider && {
    watchProviderLogoPath: provider.logoPath,
    watchProviderName: provider.name,
  }),
});

const series = (
  handle: (request: StubRequest, show: StubShow) => StubResponse,
): StubRoute['handle'] => {
  return (request) => {
    // Shows this fixture doesn't have belong to another fixture's catalogue.
    const show = showOf(request.params.id);
    return show ? handle(request, show) : undefined;
  };
};

/**
 * `GET /series/:id/binge`, by the API's own rule (`airingBingeOf`) on the
 * airing season's episodes at the request's time. Here, not in
 * `show/catalog.ts`: the auth stub loads that file without the server's
 * resolve hook, which the utils barrel needs.
 */
const airingBingeOfStub = (show: StubShow): AiringBinge | null => {
  const series = toSeries(show, { includeImages: false, preferred: undefined });
  const airing = airingSeasonOf(series);
  const episodes = airing === null ? null : toSeason(show, airing)?.episodes;
  return episodes ? airingBingeOf(series, episodes, Date.now()) : null;
};

const catalogue: readonly StubRoute[] = [
  {
    handle: series((request, show) =>
      ok(
        toSeries(show, {
          includeImages: request.query.get('include_images') === 'true',
          preferred: getPreferred(show.id),
        }),
      ),
    ),
    path: '/series/:id',
  },
  {
    handle: series((_request, show) => ok(airingBingeOfStub(show))),
    path: '/series/:id/binge',
  },
  {
    // the profile's and the Discover catalogue's shows too: marking reads
    // their seasons' episodes (the welcome's tiles are catalogue shows)
    handle: (request) => {
      const id = toNumber(request.params.id);
      const show =
        showOf(request.params.id) ??
        (id === null
          ? undefined
          : (catalogueShow(id) ?? profileStubShow(id) ?? hubShow(id)));
      if (!show) {
        return undefined;
      }
      const season = toNumber(request.params.n);
      const body = season === null ? null : toSeason(show, season);
      return body ? ok(body) : NOT_FOUND;
    },
    path: '/series/:id/season/:n',
  },
  {
    // Every regular season's runtimes, index = episode number - 1
    handle: series((_request, show) => {
      const runtimes: Record<number, number[]> = {};
      for (const number of seasonNumbers(show).filter((n) => n > 0)) {
        const minutes: number[] = [];
        for (const episode of episodesOf(show, number)) {
          minutes[episode.number - 1] = episode.runtime;
        }
        runtimes[number] = Array.from(minutes, (value) => value ?? 0);
      }
      return ok(runtimes);
    }),
    path: '/series/:id/runtimes',
  },
  {
    handle: series((request, show) => {
      if (!/^\d{1,2}$/.test(request.params.s ?? '')) {
        return fail(400, 'Expected a season number');
      }
      const season = Number(request.params.s);
      return ok(
        !seasonNumbers(show).includes(season)
          ? { ratings: {} }
          : toSeasonRatings(show, season),
      );
    }),
    path: '/series/:id/season/:s/ratings',
  },
  {
    handle: series((request, show) => {
      const view = request.query.get('view');
      if (view !== null && view !== 'credits') {
        return fail(400, 'Invalid view');
      }
      const season = toNumber(request.params.s);
      const number = toNumber(request.params.e);
      const episode =
        season === null || number === null
          ? undefined
          : findEpisode(show, season, number);
      if (!episode) {
        return NOT_FOUND;
      }
      return ok(
        view === 'credits' ? toEpisodeWithCredits(episode) : toEpisode(episode),
      );
    }),
    path: '/series/:id/season/:s/episode/:e',
  },
  {
    handle: series((request, show) => {
      const language = request.query.get('language');
      return language !== null && !/^[a-z]{2}$/.test(language)
        ? fail(400, 'Invalid language')
        : ok(toImages(getPreferred(show.id)));
    }),
    path: '/series/:id/images',
  },
  {
    handle: series((request, show) =>
      ok(contentRating(request.query.get('region') || 'US', show)),
    ),
    path: '/series/:id/content-rating',
  },
  {
    handle: series((request, show) =>
      ok(watchProviders(request.query.get('region') || 'US', show)),
    ),
    path: '/series/:id/watch-providers',
  },
  {
    handle: series((_request, show) => ok(toCredits(show))),
    path: '/series/:id/credits',
  },
  {
    handle: series((_request, show) => ok(toRecommendations(show))),
    path: '/series/:id/recommendations',
  },
  {
    handle: series((_request, show) => ok(toKeywords(show))),
    path: '/series/:id/keywords',
  },
  {
    handle: series((_request, show) => ok(toRating(show))),
    path: '/series/:id/rating',
  },
];

const me = (
  handle: (
    request: StubRequest,
    viewer: (typeof VIEWERS)[keyof typeof VIEWERS],
  ) => StubResponse,
): StubRoute['handle'] => {
  return (request) => {
    if (isForeignViewer(request.headers)) {
      return undefined;
    }
    const viewer = requireViewer(request.headers);
    return isResponse(viewer) ? viewer : handle(request, viewer);
  };
};

const mine = (userId: string) => userState(userId);

const meRoutes: readonly StubRoute[] = [
  { handle: me((_request, viewer) => ok(viewer.user)), path: '/me' },
  // Home's spotlight reads it for any signed-in viewer (Back from a show
  // page lands there); this rig's viewers have no lines.
  {
    handle: me(() => ok({ lines: {} })),
    path: '/me/home/spotlight-lines',
  },
  {
    handle: me((_request, viewer) => {
      const state = mine(viewer.id);
      return state
        ? ok(withProfileLibrary(viewer.user.username, libraryIds(state)))
        : NOT_FOUND;
    }),
    path: '/me/library-ids',
  },
  {
    handle: me((request, viewer) => {
      const state = mine(viewer.id);
      const id = toNumber(request.params.id);
      if (!state || id === null) {
        return fail(400, 'Invalid series id');
      }
      const status = {
        isFavorited: state.favorites.has(id),
        isWatchlisted: state.watchlist.has(id),
        prefs: seriesPrefs(state, id),
      };
      return ok(
        request.query.get('include') === 'state'
          ? { ...status, state: writeStateOf(state, id, Date.now()) }
          : status,
      );
    }),
    path: '/me/series/:id/status',
  },
  {
    handle: me((request, viewer) => {
      const state = mine(viewer.id);
      const id = toNumber(request.params.id);
      return state && id !== null
        ? ok(seriesPrefs(state, id))
        : fail(400, 'Invalid series id');
    }),
    path: '/me/series/:id/prefs',
  },
  {
    handle: me((request, viewer) => {
      const state = mine(viewer.id);
      const id = toNumber(request.params.id);
      if (!state || id === null) {
        return fail(400, 'Invalid series id');
      }
      const next = patchPrefs(
        seriesPrefs(state, id),
        request.body,
        Date.now(),
        [...seriesWatched(state, id).values()],
      );
      if (typeof next === 'string') {
        return fail(400, next);
      }
      setSeriesPrefs(state, id, next);
      return ok(next);
    }),
    method: 'PATCH',
    path: '/me/series/:id/prefs',
  },
];

const PROGRESS_KEYS = [
  'dateUnknown',
  'episodeNumber',
  'runtime',
  'seasonNumber',
  'watchedAt',
] as const;

/** As the API's track view: Undo needs the import id, the tags the source */
const TRACK_KEYS = [
  ...PROGRESS_KEYS,
  'importId',
  'source',
  'watchProviderLogoPath',
  'watchProviderName',
] as const;

const project = (
  items: ReadonlyArray<WatchedItem>,
  keys: ReadonlyArray<keyof WatchedItem>,
) =>
  items.map((item) =>
    Object.fromEntries(
      keys.flatMap((key) => (key in item ? [[key, item[key]]] : [])),
    ),
  );

/** `requireIsMe` plus the user lookup: the state to write to, or a response. */
const asMe = (request: StubRequest) => {
  if (isForeignViewer(request.headers)) {
    return undefined;
  }
  const pathId = request.params.id ?? '';
  const viewer = requireMe(request.headers, pathId);
  if (isResponse(viewer)) {
    return viewer;
  }
  const state = userState(viewer.id);
  return state ? { state, viewer } : NOT_FOUND;
};

const markView = (
  request: StubRequest,
): 'progress' | 'track' | null | undefined => {
  const view = request.query.get('view');
  return view === null
    ? null
    : view === 'progress' || view === 'track'
      ? view
      : undefined;
};

const markResponse = (
  request: StubRequest,
  items: ReadonlyArray<WatchedItem>,
): StubResponse =>
  ok(
    markView(request) === 'progress'
      ? project(items, PROGRESS_KEYS)
      : markView(request) === 'track'
        ? project(items, TRACK_KEYS)
        : items,
    201,
  );

const markRoute =
  (scope: 'season' | 'show'): StubRoute['handle'] =>
  (request) => {
    const who = asMe(request);
    if (who === undefined) {
      return undefined;
    }
    if (isResponse(who)) {
      return who;
    }
    if (markView(request) === undefined) {
      return fail(400, 'Invalid view');
    }
    const body = parseMarkBody(request.body);
    if (typeof body === 'string') {
      return fail(400, body);
    }
    const show = airedShowOf(request.params.sid);
    if (!show) {
      return NOT_FOUND;
    }
    const { state, viewer } = who;
    if (scope === 'show') {
      const items = markShow(state, viewer.id, show, body);
      return items
        ? markResponse(request, items)
        : fail(
            413,
            'Too many episodes to mark at once; mark seasons one by one',
          );
    }
    const season = toNumber(request.params.n);
    if (season === null) {
      return fail(400, 'Invalid season number');
    }
    return episodesOf(show, season).length === 0
      ? NOT_FOUND
      : markResponse(request, markSeason(state, viewer.id, show, season, body));
  };

const unmarkRoute =
  (scope: 'season' | 'show'): StubRoute['handle'] =>
  (request) => {
    const who = asMe(request);
    if (who === undefined) {
      return undefined;
    }
    if (isResponse(who)) {
      return who;
    }
    const show = airedShowOf(request.params.sid);
    if (!show) {
      return NOT_FOUND;
    }
    const season = scope === 'show' ? undefined : toNumber(request.params.n);
    if (season === null) {
      return fail(400, 'Invalid season number');
    }
    unmark(who.state, show.id, { season });
    return ok({ message: 'OK' });
  };

const count = (value: unknown, max: number): value is number =>
  typeof value === 'number' &&
  Number.isInteger(value) &&
  value >= 0 &&
  value <= max;

const isWatchSource = (value: unknown): value is WatchSource =>
  (WATCH_SOURCES as ReadonlyArray<unknown>).includes(value);

const isBatch = (body: unknown): body is unknown[] =>
  Array.isArray(body) && body.length >= 1 && body.length <= 50;

const batchRoutes: readonly StubRoute[] = [
  {
    handle: (request) => {
      const who = asMe(request);
      if (who === undefined) {
        return undefined;
      }
      if (isResponse(who)) {
        return who;
      }
      if (!isBatch(request.body)) {
        return fail(400, 'Batch must hold 1 to 50 items');
      }
      const restore = request.query.get('restore') === 'true';
      const items: WatchedItem[] = [];
      for (const raw of request.body as unknown[]) {
        if (
          !isRecord(raw) ||
          !isRecord(raw.episode) ||
          !isRecord(raw.tvSeries)
        ) {
          return fail(400, 'Invalid batch item');
        }
        const { episode, tvSeries } = raw;
        if (
          !count(episode.episodeNumber, 9999) ||
          !count(episode.seasonNumber, 999) ||
          !count(episode.runtime, 1440) ||
          typeof tvSeries.id !== 'number' ||
          checkWatchedAt(raw.watchedAt) !== null
        ) {
          return fail(400, 'Invalid batch item');
        }
        if (raw.userId !== who.viewer.id) {
          return fail(
            403,
            'Forbidden: Some items do not belong to the authenticated user',
          );
        }
        // As the API: the body names ids and numbers; what the row shows is
        // the catalogue's (a 404 for a series it doesn't know)
        const show = knownShowOf(tvSeries.id);
        if (!show) {
          return NOT_FOUND;
        }
        const when = {
          ...(raw.dateUnknown === true && { dateUnknown: true as const }),
          watchedAt: raw.watchedAt as number,
        };
        const provider = isRecord(raw.watchProvider)
          ? toProvider(raw.watchProvider)
          : null;
        const listed = findEpisode(
          show,
          episode.seasonNumber,
          episode.episodeNumber,
        );
        const item: WatchedItem = {
          ...(listed
            ? toWatchedItem(show, listed, who.viewer.id, when, provider ?? null)
            : unlistedItem(
                show,
                {
                  episodeNumber: episode.episodeNumber,
                  runtime: episode.runtime,
                  seasonNumber: episode.seasonNumber,
                },
                who.viewer.id,
                when,
                provider,
              )),
          // As the API: a viewer's mark is made here, a new date keeps the
          // record's source; Undo (`?restore=true`) puts back the source and
          // a sync's tag it had
          ...(restore
            ? {
                ...(typeof raw.importId === 'string' && {
                  importId: raw.importId,
                }),
                ...(isWatchSource(raw.source) && { source: raw.source }),
              }
            : {
                source:
                  seriesWatched(who.state, tvSeries.id).get(
                    episodeKey(episode.seasonNumber, episode.episodeNumber),
                  )?.source ?? ('here' as const),
              }),
        };
        items.push(item);
      }
      for (const item of items) {
        seriesWatched(who.state, item.seriesId).set(
          episodeKey(item.seasonNumber, item.episodeNumber),
          item,
        );
        clearSkipped(who.state, item.seriesId, [item]);
        if (!restore) {
          endPause(who.state, item.seriesId, [item]);
        }
      }
      return ok(items, 201);
    },
    method: 'POST',
    path: '/user/:id/watched/batch',
  },
  {
    handle: (request) => {
      const who = asMe(request);
      if (who === undefined) {
        return undefined;
      }
      if (isResponse(who)) {
        return who;
      }
      if (!isBatch(request.body)) {
        return fail(400, 'Batch must hold 1 to 50 items');
      }
      const items = request.body as unknown[];
      const parsed: Array<Readonly<{ e: number; s: number; id: number }>> = [];
      for (const raw of items) {
        if (
          !isRecord(raw) ||
          !isRecord(raw.tvSeries) ||
          typeof raw.tvSeries.id !== 'number' ||
          !count(raw.episodeNumber, 9999) ||
          !count(raw.seasonNumber, 999)
        ) {
          return fail(400, 'Invalid batch item');
        }
        if (raw.userId !== who.viewer.id) {
          return fail(
            403,
            'Forbidden: Some items do not belong to the authenticated user',
          );
        }
        parsed.push({
          e: raw.episodeNumber,
          id: raw.tvSeries.id,
          s: raw.seasonNumber,
        });
      }
      for (const item of parsed) {
        seriesWatched(who.state, item.id).delete(episodeKey(item.s, item.e));
      }
      return ok({ message: 'OK' }, 201);
    },
    method: 'POST',
    path: '/user/:id/watched/batch/delete',
  },
];

const LISTS = new Set(['favorites', 'watchlist']);

const listRoutes: readonly StubRoute[] = [
  {
    handle: (request) => {
      const who = asMe(request);
      if (who === undefined) {
        return undefined;
      }
      if (isResponse(who)) {
        return who;
      }
      const list = request.params.list ?? '';
      const body = request.body;
      if (!LISTS.has(list) || !isRecord(body) || typeof body.id !== 'number') {
        return LISTS.has(list) ? fail(400, 'Invalid list item') : NOT_FOUND;
      }
      // As the API: the item is named from the catalogue by id
      const show = knownShowOf(body.id);
      if (!show) {
        return NOT_FOUND;
      }
      const item: ListItem = {
        createdAt: Date.now(),
        id: show.id,
        posterImage: '',
        posterPath: imgPath(show.poster),
        slug: show.slug,
        status: show.status,
        title: show.title,
      };
      (list === 'favorites' ? who.state.favorites : who.state.watchlist).set(
        item.id,
        item,
      );
      return ok({ message: 'OK' }, 201);
    },
    method: 'POST',
    path: '/user/:id/list/:list',
  },
  {
    handle: (request) => {
      const who = asMe(request);
      if (who === undefined) {
        return undefined;
      }
      if (isResponse(who)) {
        return who;
      }
      const list = request.params.list ?? '';
      const itemId = toNumber(request.params.itemId);
      if (itemId === null || !(LISTS.has(list) || list === 'in_progress')) {
        return NOT_FOUND;
      }
      // `in_progress` is derived from watched episodes here: nothing to remove
      if (list !== 'in_progress') {
        (list === 'favorites'
          ? who.state.favorites
          : who.state.watchlist
        ).delete(itemId);
      }
      return ok({ message: 'OK' });
    },
    method: 'DELETE',
    path: '/user/:id/list/:list/:itemId',
  },
];

const userRoutes: readonly StubRoute[] = [
  {
    handle: (request) => {
      if (isForeignViewer(request.headers)) {
        return undefined;
      }
      const viewer = requireViewer(request.headers);
      if (isResponse(viewer)) {
        return viewer;
      }
      const pathId = request.params.id ?? '';
      const state = userExists(pathId) ? userState(pathId) : undefined;
      const view = request.query.get('view');
      if (view !== null && view !== 'progress' && view !== 'track') {
        return fail(400, 'Invalid view');
      }
      const seriesId = toNumber(request.params.sid);
      if (!state || seriesId === null) {
        return NOT_FOUND;
      }
      const items = watchedList(state, seriesId);
      return ok(
        view === 'progress'
          ? project(items, PROGRESS_KEYS)
          : view === 'track'
            ? project(items, TRACK_KEYS)
            : items,
      );
    },
    path: '/user/:id/watched/series/:sid',
  },
  ...batchRoutes,
  {
    handle: markRoute('show'),
    method: 'POST',
    path: '/user/:id/watched/series/:sid',
  },
  {
    handle: markRoute('season'),
    method: 'POST',
    path: '/user/:id/watched/series/:sid/season/:n',
  },
  {
    handle: unmarkRoute('show'),
    method: 'DELETE',
    path: '/user/:id/watched/series/:sid',
  },
  {
    handle: unmarkRoute('season'),
    method: 'DELETE',
    path: '/user/:id/watched/series/:sid/season/:n',
  },
  ...listRoutes,
];

const admin = (
  handle: (request: StubRequest, id: number) => StubResponse,
): StubRoute['handle'] => {
  return (request) => {
    if (isForeignViewer(request.headers)) {
      return undefined;
    }
    const viewer = requireViewer(request.headers);
    if (isResponse(viewer)) {
      return viewer;
    }
    // The API answers 401 for a signed-in non-admin too (`requireAuthAdmin`)
    if (viewer.user.role !== 'admin') {
      return fail(401, 'Unauthorized');
    }
    const id = toNumber(request.params.id);
    return id === null ? NOT_FOUND : handle(request, id);
  };
};

const isPreferredImages = (body: unknown): body is PreferredImages =>
  isRecord(body) &&
  typeof body.backdropColor === 'string' &&
  typeof body.backdropImagePath === 'string' &&
  (body.titleTreatmentImagePath === undefined ||
    typeof body.titleTreatmentImagePath === 'string') &&
  (body.titleTreatment === undefined || body.titleTreatment === 'text');

/** A dark colour from the image name, standing in for the dominant colour. */
const colourFor = (name: string): string => {
  const hue = [...name].reduce(
    (sum, char) => (sum * 31 + char.charCodeAt(0)) % 360,
    11,
  );
  const lightness = 0.2;
  const saturation = 0.35;
  const chroma = (1 - Math.abs(2 * lightness - 1)) * saturation;
  const channel = (n: number) => {
    const k = (n + hue / 30) % 12;
    const value =
      lightness - (chroma / 2) * Math.max(-1, Math.min(k - 3, 9 - k, 1));
    return Math.round(value * 255)
      .toString(16)
      .padStart(2, '0');
  };
  return `#${channel(0)}${channel(8)}${channel(4)}`;
};

const adminRoutes: readonly StubRoute[] = [
  {
    handle: admin((request, id) => {
      if (!isPreferredImages(request.body)) {
        return fail(400, 'Invalid preferred images');
      }
      setPreferred(id, request.body);
      return ok({ message: 'OK' });
    }),
    method: 'PUT',
    path: '/admin/preferred-images/series/:id',
  },
  {
    handle: admin((_request, id) => {
      deletePreferred(id);
      return ok({ message: 'OK' });
    }),
    method: 'DELETE',
    path: '/admin/preferred-images/series/:id',
  },
  {
    // The real route accepts TMDB image URLs only; the stub also takes its own
    // `/img/<name>` URLs, because the local images aren't on TMDB.
    handle: (request) => {
      const url = request.query.get('url') ?? '';
      const name =
        /^https:\/\/image\.tmdb\.org\/t\/p\/[^/]+\/([^/]+)$/.exec(url)?.[1] ??
        /^https?:\/\/[^/]+\/img\/([^/]+)$/.exec(url)?.[1];
      return name
        ? ok({ hex: backdropChoiceColour(name) ?? colourFor(name) })
        : {
            body: { error: 'Only TMDB image URLs are supported' },
            status: 400,
          };
    },
    path: '/dominant-color',
  },
];

const testRoutes: readonly StubRoute[] = [
  {
    handle: ({ query }) => {
      const user = query.get('user');
      if (user !== null && !(user in VIEWERS)) {
        return { body: { message: 'Unknown viewer' }, status: 400 };
      }
      reset((user ?? undefined) as Parameters<typeof reset>[0]);
      return ok({ ok: true });
    },
    method: 'POST',
    path: '/__stub/reset',
  },
];

export const routes: readonly StubRoute[] = [
  ...catalogue,
  ...meRoutes,
  ...userRoutes,
  ...adminRoutes,
  ...testRoutes,
];
