import {
  CONNECTION_SERVICES,
  type ConnectionDisconnected,
  type ConnectionService,
  type ConnectionStatus,
  type ConnectionUnresolved,
  type NotThisShow,
  type User,
  type WebhookStatus,
} from '@tvseri.es/schemas';
import { pickedServiceOf } from '@tvseri.es/utils';

import type { StubRequest, StubResponse, StubRoute } from '../types.ts';
import { NOT_CONNECTED } from './settings/connectionStatus.ts';
import {
  isSettingsViewer,
  requireSettingsViewer,
  type SettingsViewer,
} from './settings/http.ts';
import { providerInputs } from './settings/providerInput.ts';
import {
  allSettingsUsers,
  meOf,
  plexStatusOf,
  providersFor,
  settingsOf,
  stagePlex,
} from './settings/store.ts';
import { findShow } from './show/catalog.ts';
import { fail, isRecord, isResponse, ok, requireViewer } from './show/http.ts';

/**
 * Import, Connected apps and Your data add their own files (`settings-*.ts`) on
 * the same store. The other numbers (episodes, shows, follows, years) are the
 * profile fixtures' (`__profile.ts`, `__profile-pages.ts`), which every
 * settings viewer is one of.
 */

/** The services each viewer linked in this run (the native app's Connect) */
const linked = new Map<string, Set<ConnectionService>>();

/**
 * Statuses a screenshot run set (`POST /__stub/connections`), for every
 * viewer: the e2e world otherwise never links a service. A run that writes
 * (Disconnect) stages with its own session's token, in that session's world
 */
const staged = new Map<ConnectionService, ConnectionStatus>();
/** Review items a screenshot run set beside them (`unresolved`) */
const stagedUnresolved = new Map<
  ConnectionService,
  ReadonlyArray<ConnectionUnresolved>
>();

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
const TAKEN = new Set(['admin', 'settings', 'tvseries', 'avery']);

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
        ...(typeof username === 'string' && {
          username,
          // the setup's username step, as the API stamps it
          usernameChosenAt: state.user.usernameChosenAt ?? Date.now(),
        }),
        updatedAt: new Date().toISOString(),
      };
      return ok(meOf(state));
    }),
    method: 'PUT',
    path: '/me',
  },
  {
    handle: me(({ body }, { state }) => {
      const sent = providerInputs(body, [
        ...providersFor('GB'),
        ...providersFor('DE'),
      ]);
      if (!sent) {
        return fail(400, 'Invalid body');
      }
      state.user = { ...state.user, watchProviders: [...sent] };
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
      params.type === 'plex'
        ? ok(plexStatusOf(viewer.state.plex))
        : fail(404, 'Not found'),
    ),
    path: '/webhook/type/:type/status',
  },
  {
    handle: me((_, viewer) =>
      ok({
        connections: [
          ...[...(linked.get(viewer.id) ?? [])].map((service) => ({
            lastSyncedAt: null,
            profileName: 'Robin',
            service,
            status: 'ok',
            sync: null,
            unresolvedCount: 0,
          })),
          ...[...staged].map(([service, status]) => ({
            ...(status.firstSince !== undefined && {
              firstSince: status.firstSince,
            }),
            lastSyncedAt: status.lastSyncedAt,
            profileName: status.profileName,
            service,
            status: status.status ?? 'ok',
            sync: status.sync,
            unresolvedCount: status.unresolvedCount,
          })),
        ],
      }),
    ),
    path: '/me/connections',
  },
  // The native app's Connect: the session it read at Done, by the
  // member's token (any jar with a cookie links, as Robin's profile);
  // Disconnect forgets it
  {
    handle: (request) => {
      const service = request.params.service;
      if (!isConnectionService(service)) {
        return undefined;
      }
      return me((_, viewer) => {
        const body = isRecord(request.body) ? request.body : {};
        if (!Array.isArray(body.cookies) || body.cookies.length === 0) {
          return ok({ ok: false, reason: 'signed-out' }, 422);
        }
        linked.set(
          viewer.id,
          new Set([...(linked.get(viewer.id) ?? []), service]),
        );
        return ok({ ok: true, profile: 'Robin' }, 201);
      })(request);
    },
    method: 'POST',
    path: '/me/connections/:service/link',
  },
  {
    handle: (request) => {
      const service = request.params.service;
      return isConnectionService(service)
        ? me(({ query }, viewer) => {
            linked.get(viewer.id)?.delete(service);
            staged.delete(service);
            if (query.get('remove') !== 'services') {
              return ok(null, 204);
            }
            // Out of Your services too, and where it was
            const { state } = viewer;
            const list = state.user.watchProviders ?? [];
            const at = list.findIndex(
              (provider) => pickedServiceOf(provider) === service,
            );
            state.user = {
              ...state.user,
              watchProviders: list.filter((_, index) => index !== at),
            };
            return ok({
              removedAt: at === -1 ? null : at,
            } satisfies ConnectionDisconnected);
          })(request)
        : undefined;
    },
    method: 'DELETE',
    path: '/me/connections/:service',
  },
  {
    // Every service card's status: never linked in the e2e world, unless
    // a screenshot run staged one
    handle: (request) => {
      const service = request.params.service;
      return isConnectionService(service)
        ? me(() => ok(staged.get(service) ?? NOT_CONNECTED))(request)
        : undefined;
    },
    path: '/me/connections/:service',
  },
  {
    // Test-only: stage services' statuses (`{ statuses: { netflix: … } }`),
    // their review items (`{ unresolved: { netflix: [...] } }`) and Plex's
    // (`{ plex: WebhookStatus }`); an empty object clears them
    handle: (request) => {
      const body = isRecord(request.body) ? request.body : {};
      const statuses = isRecord(body.statuses) ? body.statuses : {};
      const unresolved = isRecord(body.unresolved) ? body.unresolved : {};
      staged.clear();
      stagedUnresolved.clear();
      for (const [service, items] of Object.entries(unresolved)) {
        if (isConnectionService(service) && Array.isArray(items)) {
          stagedUnresolved.set(service, items as ConnectionUnresolved[]);
        }
      }
      stagePlex(
        isRecord(body.plex) && typeof body.plex.connected === 'boolean'
          ? (body.plex as WebhookStatus)
          : null,
      );
      for (const [service, status] of Object.entries(statuses)) {
        if (isConnectionService(service) && isRecord(status)) {
          staged.set(service, {
            ...NOT_CONNECTED,
            ...status,
          } as ConnectionStatus);
        }
      }
      return ok({ message: 'OK' });
    },
    method: 'POST',
    path: '/__stub/connections',
  },
  {
    // Nothing to review, unless a screenshot run staged items
    handle: (request) => {
      const service = request.params.service;
      return isConnectionService(service)
        ? me(() =>
            ok({
              items: stagedUnresolved.get(service) ?? [],
              nextCursor: null,
            }),
          )(request)
        : undefined;
    },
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
