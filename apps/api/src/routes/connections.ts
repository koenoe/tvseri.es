import { vValidator } from '@hono/valibot-validator';
import {
  ConnectionLinkCheckRequestSchema,
  ConnectionLinkRequestSchema,
  isManualSync,
} from '@tvseri.es/schemas';
import { sleep } from '@tvseri.es/utils';
import type { Context } from 'hono';
import { Hono } from 'hono';
import * as v from 'valibot';

import { encryptSecret } from '@/lib/connections/crypto';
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
import { addWatchProvider, findUser } from '@/lib/db/user';
import type { Variables } from '@/middleware/auth';
import { SERVICE_PARAM, serviceParam } from '@/routes/serviceParam';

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

const LinkForwardSchema = forwarded(ConnectionLinkRequestSchema.entries);
const CheckForwardSchema = forwarded(ConnectionLinkCheckRequestSchema.entries);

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
  vValidator('json', CheckForwardSchema),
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
  vValidator('json', LinkForwardSchema),
  async (c) => {
    const { service } = c.req.valid('param');
    const {
      address = null,
      code,
      cookies,
      storage,
      userAgent = null,
    } = c.req.valid('json');
    // Peeked, not spent: a failed read leaves the code for another try
    const owner = await ownerOf(address, () => peekLinkCode(code, service));
    if (!owner.ok) {
      return refuseCode(c, owner.reason);
    }
    const { userId } = owner.owner;
    // A manual-sync service's Sync now: this link runs the sync too
    const syncAsked = isManualSync(service) ? owner.owner.sync : null;

    // Past its budget the test read answers as failed, so the 15s function
    // timeout never cuts the answer off
    const read = await Promise.race([
      asBrowser(userAgent, () => READERS[service].link(cookies, storage)),
      sleep(LINK_READ_BUDGET_MS).then(() => readFailure('unavailable')),
    ]);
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
      service,
      userAgent,
      userId,
    };
    // A Sync now renews the session alone, so the syncs carry on where they
    // got to; anything else is a fresh link
    const renewed = existing !== null && (await renewConnection(linked));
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
        via: 'extension',
      });
      // A linked service is one the viewer has: Where to watch should know
      // it. Only on a fresh link, so one they remove later stays removed
      await addWatchProvider(userId, READERS[service].watchProvider);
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
