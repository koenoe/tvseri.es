import { vValidator } from '@hono/valibot-validator';
import {
  ConnectionLinkCheckRequestSchema,
  ConnectionLinkRequestSchema,
  isManualSync,
} from '@tvseri.es/schemas';
import { encryptSecret } from '@tvseri.es/utils/sealedSecret';
import type { Context } from 'hono';
import { Hono } from 'hono';
import * as v from 'valibot';
import { asBrowser, readFailure } from '@/lib/connections/http';
import { READERS } from '@/lib/connections/readers';
import { queueSync, scopeOf } from '@/lib/connections/request';
import {
  getConnection,
  renewConnection,
  saveConnection,
} from '@/lib/db/connections';
import { reserveLinkAttempt } from '@/lib/db/connections/linkAttempts';
import {
  consumeLinkCode,
  type LinkCodeOwner,
  peekLinkCode,
} from '@/lib/db/connections/linkCode';
import { findUser, stampAppConnected } from '@/lib/db/user';
import { addWatchProvider } from '@/lib/db/user/linkedServices';
import type { Variables } from '@/middleware/auth';
import { SERVICE_PARAM, serviceParam } from '@/routes/serviceParam';
import { within } from '@/utils/within';

/** Within the API's 15s, with room to store the result */
const LINK_READ_BUDGET_MS = 11_000;

/**
 * The extension posts a service session with a link code, through the web's
 * forward (which holds the API key). One real read through the service's
 * reader proves the session before anything is stored.
 */
const app = new Hono<{ Variables: Variables }>();

/** The first `x-forwarded-for` hop: this API can't see the client behind the web */
const forwarded = <T extends v.ObjectEntries>(entries: T) =>
  v.object({
    ...entries,
    address: v.optional(v.pipe(v.string(), v.minLength(1), v.maxLength(64))),
  });

/**
 * The web's app route adds who is linking: the viewer its token names, and
 * that the link came from the app. Only the web (with the API key) sends
 * these; the extension's public forward passes its schema's fields alone.
 */
const LinkForwardSchema = forwarded({
  ...ConnectionLinkRequestSchema.entries,
  userId: v.optional(v.pipe(v.string(), v.minLength(1))),
  via: v.optional(v.picklist(['app', 'extension']), 'extension'),
});
const CheckForwardSchema = forwarded(ConnectionLinkCheckRequestSchema.entries);

/**
 * A body the schema refuses may still carry a session: its 400 says only
 * that, never the validator's issues (which quote the input), and nothing
 * of it is logged
 */
const refuseQuietly: Parameters<typeof vValidator>[2] = (result, c) =>
  result.success
    ? undefined
    : c.json({ ok: false, reason: 'bad-code' } as const, 400);

type CodeOwner =
  | Readonly<{ ok: true; owner: LinkCodeOwner }>
  | Readonly<{ ok: false; reason: 'bad-code' | 'rate-limited' }>;

/**
 * The one path for link and check. Unknown, expired, used and another
 * service's codes look alike: nothing to probe.
 */
const ownerOf = async (
  address: string | null,
  find: () => Promise<LinkCodeOwner | null>,
): Promise<CodeOwner> => {
  const attempt = await reserveLinkAttempt(address);
  if (!attempt) {
    return { ok: false, reason: 'rate-limited' };
  }
  const owner = await find();
  if (!owner) {
    return { ok: false, reason: 'bad-code' };
  }
  // A right code never counts, even if the link's test read fails later
  await attempt.release();
  return { ok: true, owner };
};

const refuseCode = (
  c: Context,
  reason: Extract<CodeOwner, Readonly<{ ok: false }>>['reason'],
) =>
  reason === 'rate-limited'
    ? c.json({ ok: false, reason } as const, 429)
    : c.json({ ok: false, reason } as const, 404);

app.post(
  `/${SERVICE_PARAM}/link/check`,
  serviceParam,
  vValidator('json', CheckForwardSchema, refuseQuietly),
  async (c) => {
    const { service } = c.req.valid('param');
    const { address = null, code } = c.req.valid('json');
    const owner = await ownerOf(address, () => peekLinkCode(code, service));
    if (!owner.ok) {
      return refuseCode(c, owner.reason);
    }
    const user = await findUser({ userId: owner.owner.userId });
    // A code outliving its account (deleted meanwhile) links to no one
    if (!user) {
      return c.json({ ok: false, reason: 'bad-code' } as const, 404);
    }
    return c.json({ ok: true, username: user.username } as const);
  },
);

app.post(
  `/${SERVICE_PARAM}/link`,
  serviceParam,
  vValidator('json', LinkForwardSchema, refuseQuietly),
  async (c) => {
    const { service } = c.req.valid('param');
    const {
      address = null,
      code,
      cookies,
      failed,
      storage,
      userAgent = null,
      userId: viewer,
      via,
    } = c.req.valid('json');
    // Peeked, not spent: a failed read leaves the code for another try. A
    // code someone else minted reads as any wrong one to a named viewer
    const owner = await ownerOf(address, async () => {
      const found = await peekLinkCode(code, service);
      return found && (viewer === undefined || found.userId === viewer)
        ? found
        : null;
    });
    if (!owner.ok) {
      return refuseCode(c, owner.reason);
    }
    // The browser had no session to send (a renewal in the service's tab
    // failed): said here so the server sees it, the code left for a retry
    if (failed) {
      console.warn(
        `[LINK] ${service}: renewal failed in the browser (${failed})`,
      );
      return c.json(
        {
          ok: false,
          reason: failed === 'signed-out' ? 'signed-out' : 'test-read-failed',
        } as const,
        422,
      );
    }
    const { userId } = owner.owner;
    // A manual-sync service's Sync now: this link runs the sync too
    const syncAsked = isManualSync(service) ? owner.owner.sync : null;

    // Past its budget the test read answers as failed, so the 15s function
    // timeout never cuts the answer off
    const outcome = await within(
      asBrowser(userAgent, () => READERS[service].link(cookies, storage)),
      LINK_READ_BUDGET_MS,
    );
    const read = outcome.timedOut ? readFailure('unavailable') : outcome.value;
    if (!read.ok) {
      // The member only sees "didn't answer the check": this says which way
      console.warn(`[LINK] ${service}: the test read failed (${read.reason})`);
      return c.json(
        {
          ok: false,
          reason:
            read.reason === 'signed-out' ? 'signed-out' : 'test-read-failed',
        } as const,
        422,
      );
    }

    // A Sync now syncs the connection there is, never another profile's
    // history: that's Disconnect and Connect. The code stays for a retry
    const existing = syncAsked ? await getConnection(userId, service) : null;
    if (existing && existing.profileId !== read.profileId) {
      return c.json({ ok: false, reason: 'profile-changed' } as const, 422);
    }

    // Spent only now. Gone meanwhile (a racing link used it, it expired
    // during the read, it was revoked): nothing is stored
    if (!(await consumeLinkCode(code, service, userId))) {
      return c.json({ ok: false, reason: 'bad-code' } as const, 404);
    }
    const secret = await encryptSecret(userId, service, read.secret);
    const linked = {
      profileId: read.profileId,
      profileName: read.profileName,
      secret,
      // Beside a session handed over for a while: when it runs out
      ...(read.expiresAt !== undefined && { secretExpiresAt: read.expiresAt }),
      service,
      userAgent,
      userId,
    };
    // A Sync now renews the session alone, so the syncs carry on where they
    // got to; anything else is a fresh link
    const renewed =
      existing !== null &&
      linked.secretExpiresAt !== undefined &&
      (await renewConnection({
        ...linked,
        secretExpiresAt: linked.secretExpiresAt,
      }));
    if (!renewed) {
      await saveConnection({
        ...linked,
        createdAt: Date.now(),
        lastSyncedAt: null,
        latestEpisodeTitle: read.latest?.episodeTitle ?? null,
        latestTitle: read.latest?.title ?? null,
        latestWatchedAt: read.latest?.watchedAt ?? null,
        status: 'ok',
        total: read.total,
        via,
      });
      // If it syncs, it's one of the viewer's services: Where to watch
      // should know it. It stays while connected (a save keeps it);
      // Disconnect can take it out. A renewal finds it there already
      await addWatchProvider(userId, READERS[service].watchProvider);
      // Finish setting up is closed for good, a disconnect too
      await stampAppConnected({ id: userId });
    }
    if (syncAsked) {
      // Consistent: the claim holds only while the stored run is the one
      // read. A run under way (busy) reads the new session at its next step
      const connection = await getConnection(userId, service, true);
      if (connection) {
        await queueSync(userId, service, connection, {
          scope: scopeOf(connection, syncAsked),
        });
      }
    }
    return c.json({ ok: true, profile: read.profileName } as const, 201);
  },
);

export default app;
