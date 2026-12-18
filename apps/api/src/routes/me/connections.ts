import { randomUUID } from 'node:crypto';
import { vValidator } from '@hono/valibot-validator';
import {
  type ConnectionDisconnected,
  ConnectionDismissAllQuerySchema,
  ConnectionDismissRequestSchema,
  ConnectionMemberLinkRequestSchema,
  ConnectionResolveRequestSchema,
  type ConnectionStatus,
  type ConnectionSummaryList,
  ConnectionSyncRequestSchema,
  canSyncNow,
  isManualSync,
  LinkCodeCancelRequestSchema,
  LinkCodeRequestSchema,
  manualSyncAgainAt,
  NotThisShowForgetQuerySchema,
  type NotThisShowList,
  NotThisShowRequestSchema,
  syncTag,
  syncTagPrefix,
  UnresolvedKeySchema,
} from '@tvseri.es/schemas';
import { Hono } from 'hono';
import * as v from 'valibot';

import { readShow } from '@/lib/catalogue';
import { linkSession } from '@/lib/connections/link';
import { READERS } from '@/lib/connections/readers';
import { queueSync, scopeOf } from '@/lib/connections/request';
import {
  deleteConnection,
  getConnection,
  listConnectionSummaries,
} from '@/lib/db/connections';
import { reserveMemberLinkAttempt } from '@/lib/db/connections/linkAttempts';
import { mintLinkCode, revokeLinkCode } from '@/lib/db/connections/linkCode';
import {
  countNotThisShow,
  forgetNotThisShow,
  listNotThisShow,
  matchedTitles,
  rememberNotThisShow,
} from '@/lib/db/connections/notThisShow';
import { isSyncStalled, runForCard } from '@/lib/db/connections/sync';
import {
  closeUnresolved,
  countUnresolved,
  dismissAllUnresolved,
  listUnresolved,
} from '@/lib/db/connections/unresolved';
import { stampAppConnected } from '@/lib/db/user';
import { removeLinkedService } from '@/lib/db/user/linkedServices';
import { getMarkOfTitles, getMarksByProvider } from '@/lib/db/watched';
import { writeWatchedBatch } from '@/lib/imports/write';
import type { SignedInVariables } from '@/middleware/auth';
import { SERVICE_PARAM, serviceParam } from '@/routes/serviceParam';

// Mounted under /me, behind its requireAuth()
const app = new Hono<{ Variables: SignedInVariables }>();

app.get('/', async (c) => {
  const { user } = c.get('auth');
  const [connections, notThisShow] = await Promise.all([
    listConnectionSummaries(user.id),
    countNotThisShow(user.id),
  ]);
  return c.json({
    connections: [...connections],
    notThisShow,
  } satisfies ConnectionSummaryList);
});

/**
 * A manual-sync service's Sync now waits ten minutes after its last full
 * sync (429, with when it may); a run under way is a 409. Null: it may
 */
const manualSyncRefusal = (
  connection: Readonly<{
    lastSyncedAt: number | null;
    sync?: Parameters<typeof isSyncStalled>[0];
  }>,
) => {
  const { sync } = connection;
  if (
    sync &&
    (sync.state === 'queued' || sync.state === 'running') &&
    !isSyncStalled(sync)
  ) {
    return {
      body: { message: 'A sync is already running' },
      status: 409,
    } as const;
  }
  const retryAt = manualSyncAgainAt(connection.lastSyncedAt);
  return retryAt === null
    ? null
    : ({
        body: { message: 'Synced a moment ago', retryAt },
        status: 429,
      } as const);
};

// `sync`: a manual-sync service's Sync now, whose link runs the sync. Any
// other service syncs on the server, so its code only links
app.post('/link-code', vValidator('json', LinkCodeRequestSchema), async (c) => {
  const { user } = c.get('auth');
  const { service, sync } = c.req.valid('json');
  if (sync && !isManualSync(service)) {
    return c.json({ message: 'Only a manual-sync service syncs on link' }, 400);
  }
  const connection = sync ? await getConnection(user.id, service) : null;
  const refusal = connection ? manualSyncRefusal(connection) : null;
  if (refusal) {
    return c.json(refusal.body, refusal.status);
  }
  return c.json(await mintLinkCode(user.id, service, Date.now(), sync), 201);
});

// Only the code the card holds: minting for another card replaced it
app.delete(
  '/link-code',
  vValidator('json', LinkCodeCancelRequestSchema),
  async (c) => {
    const { user } = c.get('auth');
    await revokeLinkCode(user.id, c.req.valid('json').code);
    return c.body(null, 204);
  },
);

const SERVICE = `/${SERVICE_PARAM}`;

/**
 * The app's link: the session its web view holds once the member pressed
 * Done, linked to the member the token names. No code, as the app is
 * signed in; the same one proving read as the extension's code link
 * (`linkSession`). A body the schema refuses may still carry a session:
 * its 400 says nothing of it.
 */
app.post(
  `${SERVICE}/link`,
  serviceParam,
  vValidator('json', ConnectionMemberLinkRequestSchema, (result, c) =>
    result.success ? undefined : c.json({ message: 'Invalid link' }, 400),
  ),
  async (c) => {
    const { user } = c.get('auth');
    const { service } = c.req.valid('param');
    if (isManualSync(service)) {
      return c.json({ message: 'Not found' }, 404);
    }
    const { cookies, userAgent = null } = c.req.valid('json');
    const attempt = await reserveMemberLinkAttempt(user.id);
    if (!attempt) {
      return c.json({ ok: false, reason: 'rate-limited' } as const, 429);
    }
    const linked = await linkSession({
      cookies,
      service,
      // Nothing to spend: the token was the proof
      spend: async () => true,
      // A manual-sync service's Sync now asks through the extension's code
      syncAsked: null,
      userAgent,
      userId: user.id,
      via: 'app',
    });
    if (!linked.ok) {
      return c.json(linked, 422);
    }
    // Only failed reads count
    await attempt.release();
    return c.json({ ok: true, profile: linked.profile } as const, 201);
  },
);

const NO_MARKS = { recent: [], week: [] } as const;

const NOT_CONNECTED: ConnectionStatus = {
  connected: false,
  lastSyncedAt: null,
  latest: null,
  linkedAt: null,
  profileName: null,
  recent: [],
  resumeFrom: null,
  status: null,
  sync: null,
  total: null,
  unresolvedCount: 0,
  week: [],
};

// DynamoDB only, so it sits on the write function and reflects a link the
// moment it lands
app.get(SERVICE, serviceParam, async (c) => {
  const { user } = c.get('auth');
  const { service } = c.req.valid('param');
  const connection = await getConnection(user.id, service);
  if (!connection) {
    return c.json(NOT_CONNECTED);
  }
  // Every play a sync wrote is no newer than the newest play its runs read,
  // hand marks included (`latestPlay`, kept across a relink and a
  // Disconnect; `syncedThrough` and the run's `newest` for runs from before
  // it): the card reads from there down, and reads nothing while no sync
  // has read a play
  const through = Math.max(
    connection.latestPlay ?? 0,
    connection.syncedThrough ?? 0,
    connection.sync?.latestPlay ?? 0,
    connection.sync?.newest ?? 0,
  );
  const [marks, unresolvedCount] = await Promise.all([
    through > 0
      ? getMarksByProvider({
          importIdPrefix: syncTagPrefix(service),
          providerName: READERS[service].watchProvider.name,
          through,
          userId: user.id,
        })
      : NO_MARKS,
    countUnresolved(user.id, service),
  ]);
  const latest =
    connection.latestTitle && connection.latestWatchedAt !== null
      ? {
          episodeTitle: connection.latestEpisodeTitle,
          title: connection.latestTitle,
          watchedAt: connection.latestWatchedAt,
        }
      : null;
  // Only a card with no mark of the sync's own shows `latest`
  const ownMark =
    latest?.episodeTitle && marks.recent.length === 0
      ? await getMarkOfTitles({
          episodeTitle: latest.episodeTitle,
          title: latest.title,
          userId: user.id,
          watchedAt: latest.watchedAt,
        })
      : null;
  return c.json({
    connected: true,
    lastSyncedAt: connection.lastSyncedAt,
    latest: latest && { ...latest, ...(ownMark && { mark: ownMark }) },
    ...(connection.firstSince !== undefined && {
      firstSince: connection.firstSince,
    }),
    linkedAt: connection.createdAt,
    profileName: connection.profileName,
    recent: [...marks.recent],
    resumeFrom:
      connection.lastSyncedAt === null && !connection.sync
        ? (connection.syncedThrough ?? null)
        : null,
    status: connection.status,
    // `stalled` is the claim's own test, so the card offers Sync now exactly
    // when the claim would take it
    sync: connection.sync ? runForCard(connection.sync) : null,
    total: connection.total,
    unresolvedCount,
    week: [...marks.week],
  } satisfies ConnectionStatus);
});

/**
 * Optional: the button before this one sent none, and an admin's sends none.
 * The validator reads a body sent without a JSON content type as `{}`.
 */
const SyncNowBodySchema = v.union([
  v.null(),
  v.strictObject({}),
  ConnectionSyncRequestSchema,
]);

// Syncs run nightly; a viewer may sync now only until the first has
// finished (to see the connection work), admins any time. A manual-sync
// service has no nightly run: its Sync now goes through the extension's
// link, which renews the session first, and this route only reads with the
// session stored
app.post(
  `${SERVICE}/sync`,
  serviceParam,
  vValidator('json', SyncNowBodySchema),
  async (c) => {
    const { user } = c.get('auth');
    const { service } = c.req.valid('param');
    const body = c.req.valid('json');
    const request = body && 'since' in body ? body : null;
    // Consistent: the claim holds only while the stored run is the one read
    const connection = await getConnection(user.id, service, true);
    if (!connection) {
      return c.json(
        { message: `${READERS[service].watchProvider.name} is not connected` },
        404,
      );
    }
    if (!canSyncNow(user.role, connection.lastSyncedAt, service)) {
      return c.json({ message: 'Syncs run every night' }, 403);
    }
    const refusal = isManualSync(service)
      ? manualSyncRefusal(connection)
      : null;
    if (refusal) {
      return c.json(refusal.body, refusal.status);
    }
    const scope = scopeOf(connection, request);
    if ((await queueSync(user.id, service, connection, { scope })) === 'busy') {
      return c.json({ message: 'A sync is already running' }, 409);
    }
    return c.json({ state: 'queued' } as const, 202);
  },
);

const UnresolvedQuerySchema = v.object({
  cursor: v.optional(UnresolvedKeySchema),
});

app.get(
  `${SERVICE}/unresolved`,
  serviceParam,
  vValidator('query', UnresolvedQuerySchema),
  async (c) => {
    const { user } = c.get('auth');
    const { cursor } = c.req.valid('query');
    return c.json(
      await listUnresolved(
        user.id,
        c.req.valid('param').service,
        cursor ?? null,
      ),
    );
  },
);

app.post(
  `${SERVICE}/unresolved/resolve`,
  serviceParam,
  vValidator('json', ConnectionResolveRequestSchema),
  async (c) => {
    const { user } = c.get('auth');
    const { service } = c.req.valid('param');
    const { items, keys } = c.req.valid('json');
    const result = await writeWatchedBatch(
      user.id,
      // A tag of its own: the card's activity shows the picks with the sync's
      syncTag(service, randomUUID()),
      items,
      { watchProvider: READERS[service].watchProvider },
    );
    const closed = await closeUnresolved(user.id, service, keys, 'resolvedAt');
    return c.json({ closed, skipped: result.skipped, written: result.written });
  },
);

app.post(
  `${SERVICE}/unresolved/dismiss-all`,
  serviceParam,
  vValidator('query', ConnectionDismissAllQuerySchema),
  async (c) => {
    const { user } = c.get('auth');
    const { group } = c.req.valid('query');
    const closed = await dismissAllUnresolved(
      user.id,
      c.req.valid('param').service,
      group,
    );
    return c.json({ closed });
  },
);

app.post(
  `${SERVICE}/unresolved/dismiss`,
  serviceParam,
  vValidator('json', ConnectionDismissRequestSchema),
  async (c) => {
    const { user } = c.get('auth');
    const { keys } = c.req.valid('json');
    const closed = await closeUnresolved(
      user.id,
      c.req.valid('param').service,
      keys,
      'dismissedAt',
    );
    return c.json({ closed });
  },
);

// Not this show (HS States 4): kept per service, across a Disconnect
app.get(`${SERVICE}/not-this-show`, serviceParam, async (c) => {
  const { user } = c.get('auth');
  const items = await listNotThisShow(user.id, c.req.valid('param').service);
  return c.json({ items: [...items] } satisfies NotThisShowList);
});

app.post(
  `${SERVICE}/not-this-show`,
  serviceParam,
  vValidator('json', NotThisShowRequestSchema),
  async (c) => {
    const { user } = c.get('auth');
    const { service } = c.req.valid('param');
    const { seriesId } = c.req.valid('json');
    const matched = await matchedTitles(user.id, service, seriesId);
    // A match synced before the titles were kept: the matcher only writes a
    // show whose title is the service's (exactly, as it reads titles), so
    // the show's own title stands in for it
    const show = matched.length > 0 ? null : await readShow(seriesId, 'mark');
    const titles = show ? [show.title] : matched;
    if (titles.length === 0) {
      return c.json({ message: 'No title of this service matched it' }, 404);
    }
    const items = await rememberNotThisShow(
      user.id,
      service,
      seriesId,
      titles,
      Date.now(),
    );
    return c.json({ items: [...items] } satisfies NotThisShowList, 201);
  },
);

app.delete(
  `${SERVICE}/not-this-show`,
  serviceParam,
  vValidator('query', NotThisShowForgetQuerySchema),
  async (c) => {
    const { user } = c.get('auth');
    const { seriesId, title } = c.req.valid('query');
    await forgetNotThisShow(
      user.id,
      c.req.valid('param').service,
      seriesId,
      title,
    );
    return c.body(null, 204);
  },
);

/** `?remove=services`: Disconnect's "Also remove … from Your services" */
const DisconnectQuerySchema = v.object({
  remove: v.optional(v.literal('services')),
});

// The connection first: a service taken out of the list while still
// connected would be put back by the next save
app.delete(
  SERVICE,
  serviceParam,
  vValidator('query', DisconnectQuerySchema),
  async (c) => {
    const { user } = c.get('auth');
    const { service } = c.req.valid('param');
    // Finish setting up stays closed: stamped here for a member who
    // connected before the stamp existed
    if (await deleteConnection(user.id, service)) {
      await stampAppConnected(user);
    }
    if (c.req.valid('query').remove !== 'services') {
      return c.body(null, 204);
    }
    return c.json({
      removedAt: await removeLinkedService(user, service),
    } satisfies ConnectionDisconnected);
  },
);

export default app;
