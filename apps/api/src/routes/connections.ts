import { vValidator } from '@hono/valibot-validator';
import {
  ConnectionLinkCheckRequestSchema,
  ConnectionLinkRequestSchema,
  isManualSync,
} from '@tvseri.es/schemas';
import type { Context } from 'hono';
import { Hono } from 'hono';
import * as v from 'valibot';
import { linkSession } from '@/lib/connections/link';
import { reserveLinkAttempt } from '@/lib/db/connections/linkAttempts';
import {
  consumeLinkCode,
  type LinkCodeOwner,
  peekLinkCode,
} from '@/lib/db/connections/linkCode';
import { findUser } from '@/lib/db/user';
import type { Variables } from '@/middleware/auth';
import { SERVICE_PARAM, serviceParam } from '@/routes/serviceParam';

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
    } = c.req.valid('json');
    // Peeked, not spent: a failed read leaves the code for another try
    const owner = await ownerOf(address, () => peekLinkCode(code, service));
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
    const linked = await linkSession({
      cookies,
      service,
      // Spent only once the session proved good. Gone meanwhile (a racing
      // link used it, it expired during the read, it was revoked): nothing
      // is stored
      spend: async () =>
        (await consumeLinkCode(code, service, userId)) !== null,
      storage,
      // A manual-sync service's Sync now: this link runs the sync too
      syncAsked: isManualSync(service) ? owner.owner.sync : null,
      userAgent,
      userId,
      via: 'extension',
    });
    return linked.ok
      ? c.json({ ok: true, profile: linked.profile } as const, 201)
      : c.json(linked, linked.reason === 'bad-code' ? 404 : 422);
  },
);

export default app;
