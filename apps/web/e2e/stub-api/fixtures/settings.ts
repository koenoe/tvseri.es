import {
  CONNECTION_SERVICES,
  type ConnectionService,
  type ConnectionStatus,
  type NotThisShow,
  type User,
  type WebhookStatus,
} from '@tvseri.es/schemas';

import type { StubRequest, StubResponse, StubRoute } from '../types.ts';
import {
  isSettingsViewer,
  requireSettingsViewer,
  type SettingsViewer,
} from './settings/http.ts';
import {
  allSettingsUsers,
  meOf,
  plexMarks,
  providersFor,
  settingsOf,
  stubPlexUrlWorks,
} from './settings/store.ts';
import { findShow } from './show/catalog.ts';
import { fail, isRecord, isResponse, ok, requireViewer } from './show/http.ts';

/**
 * Settings: the profile, services and region, the watch time, and the Plex
 * status line. Import, Connected apps and Your data add their own files
 * (`settings-*.ts`) on the same store. The other numbers (episodes, shows,
 * follows, years) are the profile fixtures' (`__profile.ts`,
 * `__profile-pages.ts`), which every settings viewer is one of.
 */

const NOT_CONNECTED: ConnectionStatus = {
  connected: false,
  lastSyncedAt: null,
  latest: null,
  profileName: null,
  recent: [],
  resumeFrom: null,
  status: null,
  sync: null,
  total: null,
  unresolvedCount: 0,
  week: [],
};

/** Not this show, per `<viewer id>:<service>`, newest first */
const remembered = new Map<string, ReadonlyArray<NotThisShow>>();

const rememberedOf = (
  viewerId: string,
  service: ConnectionService,
): ReadonlyArray<NotThisShow> => remembered.get(`${viewerId}:${service}`) ?? [];

const isConnectionService = (
  value: string | undefined,
): value is ConnectionService =>
  (CONNECTION_SERVICES as ReadonlyArray<string | undefined>).includes(value);

const me =
  (handle: (request: StubRequest, viewer: SettingsViewer) => StubResponse) =>
  (request: StubRequest): StubResponse | undefined => {
    const viewer = requireSettingsViewer(request.headers);
    if (isSettingsViewer(viewer)) {
      return handle(request, viewer);
    }
    // Another fixture's viewer (Home's issuer, the profile's visitors): their
    // own fixtures answer. Without a token it is the API's 401.
    return request.headers.authorization && !isOurs(request)
      ? undefined
      : viewer;
  };

/** A token for one of the settings store's viewers (deleted ones included). */
const isOurs = (request: StubRequest): boolean => {
  const viewer = requireViewer(request.headers);
  return !isResponse(viewer) && settingsOf(viewer.id) !== undefined;
};

const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/;
/** Usernames the stub treats as taken by someone else. */
const TAKEN = new Set(['admin', 'settings', 'tvseries', 'margaux']);

const isTaken = (username: string, selfId: string): boolean =>
  TAKEN.has(username) ||
  allSettingsUsers().some((u) => u.username === username && u.id !== selfId);

const publicUser = (user: User) => ({
  createdAt: user.createdAt,
  id: user.id,
  role: user.role,
  username: user.username,
  version: user.version,
  watchProviders: user.watchProviders ?? [],
});

const userState = (id: string) => settingsOf(id);

const plexStatus = (viewer: SettingsViewer): WebhookStatus => {
  const plex = viewer.state.plex;
  if (!plex) {
    return { connected: false };
  }
  return {
    connected: true,
    createdAt: plex.createdAt,
    lastAccount: plex.lastAccount,
    lastReceivedAt: plex.lastReceivedAt,
    onlyAccount: plex.onlyAccount,
    paused: plex.paused,
    ...plexMarks(plex),
    urlWorks: stubPlexUrlWorks(),
  };
};

/**
 * The viewer's own account (`GET`/`PUT /me`, services) and the region's
 * services: `__account.ts` serves these before the profile fixtures, so a
 * settings edit (and `lastImport`) is what every page's `GET /me` sees.
 */
export const ACCOUNT_ROUTES: readonly StubRoute[] = [
  {
    handle: me((_request, { state }) => ok(meOf(state))),
    path: '/me',
  },
  {
    handle: me(({ body }, { id, state }) => {
      if (!isRecord(body)) {
        return fail(400, 'Invalid body');
      }
      const { country, name, username } = body;
      if (
        country === undefined &&
        name === undefined &&
        username === undefined
      ) {
        return fail(400, 'Nothing to update');
      }
      if (
        country !== undefined &&
        (typeof country !== 'string' || !/^[A-Z]{2}$/.test(country))
      ) {
        return fail(400, 'Invalid country');
      }
      if (
        name !== undefined &&
        (typeof name !== 'string' || name.length > 128)
      ) {
        return fail(400, 'Invalid name');
      }
      if (username !== undefined) {
        if (
          typeof username !== 'string' ||
          username.length < 3 ||
          username.length > 128 ||
          !SLUG.test(username)
        ) {
          return fail(400, 'Invalid username');
        }
        if (isTaken(username, id)) {
          return fail(409, 'UsernameAlreadyTaken');
        }
      }
      state.user = {
        ...state.user,
        ...(typeof country === 'string' && { country }),
        ...(typeof name === 'string' && { name }),
        ...(typeof username === 'string' && { username }),
        updatedAt: new Date().toISOString(),
      };
      return ok(meOf(state));
    }),
    method: 'PUT',
    path: '/me',
  },
  {
    handle: me(({ body }, { state }) => {
      if (!isRecord(body) || !Array.isArray(body.watchProviders)) {
        return fail(400, 'Invalid body');
      }
      // As the API does: it builds each logo itself (clients send the path)
      const known = [...providersFor('GB'), ...providersFor('DE')];
      state.user = {
        ...state.user,
        watchProviders: (
          body.watchProviders as NonNullable<User['watchProviders']>
        ).map((provider) => ({
          ...provider,
          logo: known.find((p) => p.id === provider.id)?.logo ?? '',
        })),
      };
      return ok(meOf(state));
    }),
    method: 'PUT',
    path: '/me/watch-providers',
  },
  {
    handle: ({ query }) =>
      ok(providersFor((query.get('region') ?? 'US').toUpperCase())),
    path: '/discover/watch-providers',
  },
];

export const routes: readonly StubRoute[] = [
  {
    handle: ({ params }) => {
      const user = allSettingsUsers().find(
        (u) => u.username === params.username?.toLowerCase(),
      );
      if (user) {
        return ok(publicUser(user));
      }
      return TAKEN.has(params.username ?? '')
        ? ok({
            createdAt: '2024-01-01T00:00:00.000Z',
            id: '01STUBTAKEN000000000000000',
            role: 'user',
            username: params.username,
            version: 1,
            watchProviders: [],
          })
        : undefined;
    },
    path: '/user/by-username/:username',
  },
  {
    handle: ({ params }) => {
      const state = userState(params.id ?? '');
      return state ? ok({ runtime: state.counts.runtime }) : undefined;
    },
    path: '/user/:id/watched/runtime',
  },
  {
    handle: me(({ params }, viewer) =>
      params.type === 'plex' ? ok(plexStatus(viewer)) : fail(404, 'Not found'),
    ),
    path: '/webhook/type/:type/status',
  },
  {
    // TEMP synergy screenshots
    handle: (request) =>
      isConnectionService(request.params.service)
        ? me((_r, viewer) => {
            if (viewer.state.user.username !== 'rae') return ok(NOT_CONNECTED);
            const now = Date.now();
            const run = {
              error: null,
              films: 0,
              finishedAt: now - 3600_000,
              notThisShow: 0,
              requestedAt: now - 3700_000,
              skipped: 0,
              stalled: false,
              state: 'ok',
              unresolved: 0,
              unresolvedOverflow: 0,
              written: 3,
            };
            const live = {
              ...NOT_CONNECTED,
              connected: true,
              lastSyncedAt: now - 3600_000,
              status: 'ok',
              sync: run,
              total: 120,
            };
            const map: Record<string, unknown> = {
              appletv: {
                ...live,
                sync: { ...run, error: 'changed', state: 'failed' },
              },
              bbc: live,
              disney: { ...live, lastSyncedAt: now - 3 * 86_400_000 },
              netflix: { ...live, status: 'signed-out' },
              paramount: {
                ...live,
                lastSyncedAt: null,
                profileName: 'Koen',
                sync: null,
              },
              prime: { ...live, profileName: 'Koen' },
            };
            return ok(map[request.params.service ?? ''] ?? NOT_CONNECTED);
          })(request)
        : undefined,
    path: '/me/connections/:service',
  },
  {
    // Never linked, so nothing to review
    handle: (request) =>
      isConnectionService(request.params.service)
        ? me(() => ok({ items: [], nextCursor: null }))(request)
        : undefined,
    path: '/me/connections/:service/unresolved',
  },
  // Not this show: remembered per viewer and service (this test's copy)
  {
    handle: (request) =>
      isConnectionService(request.params.service)
        ? me((_, viewer) =>
            ok({
              items: [
                ...rememberedOf(
                  viewer.id,
                  request.params.service as ConnectionService,
                ),
              ],
            }),
          )(request)
        : undefined,
    path: '/me/connections/:service/not-this-show',
  },
  {
    handle: (request) => {
      const service = request.params.service;
      if (!isConnectionService(service)) {
        return undefined;
      }
      return me((_, viewer) => {
        const seriesId = isRecord(request.body)
          ? Number(request.body.seriesId)
          : Number.NaN;
        // The API's fallback: the show's own title stands in for the
        // service's (the stub keeps no matched titles)
        const show = findShow(seriesId);
        if (!show) {
          return fail(404, 'No title of this service matched it');
        }
        const item: NotThisShow = {
          at: Date.now(),
          seriesId,
          serviceTitle: show.title,
          title: show.title.toLowerCase(),
        };
        const list = rememberedOf(viewer.id, service).filter(
          (kept) => !(kept.seriesId === seriesId && kept.title === item.title),
        );
        remembered.set(`${viewer.id}:${service}`, [item, ...list]);
        return ok({ items: [item] }, 201);
      })(request);
    },
    method: 'POST',
    path: '/me/connections/:service/not-this-show',
  },
  {
    handle: (request) => {
      const service = request.params.service;
      if (!isConnectionService(service)) {
        return undefined;
      }
      return me((_, viewer) => {
        const seriesId = Number(request.query.get('seriesId'));
        const title = request.query.get('title');
        remembered.set(
          `${viewer.id}:${service}`,
          rememberedOf(viewer.id, service).filter(
            (kept) => !(kept.seriesId === seriesId && kept.title === title),
          ),
        );
        return ok(null, 204);
      })(request);
    },
    method: 'DELETE',
    path: '/me/connections/:service/not-this-show',
  },
];
