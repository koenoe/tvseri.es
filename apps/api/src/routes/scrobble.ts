import {
  PLEX_SCROBBLE_EVENT,
  type ScrobbleProvider,
} from '@tvseri.es/constants';
import {
  PlexMetadataSchema,
  type ScrobbleAccount,
  type ScrobbleEvent,
  type ScrobbleMetadata,
} from '@tvseri.es/schemas';
import { type Context, Hono } from 'hono';
import { HTTPException } from 'hono/http-exception';
import { Resource } from 'sst';
import * as v from 'valibot';

import { findWebhookToken, recordScrobbleReceived } from '@/lib/db/webhooks';
import { sendMessage } from '@/lib/sqs';

const app = new Hono();

// As Plex sends it: only `Metadata` is validated (PlexMetadataSchema), and
// only for a watched episode
type PlexPayload = Readonly<{
  event?: unknown;
  Account?: Readonly<{ id?: unknown; title?: unknown }>;
  Metadata?: Readonly<{ librarySectionType?: unknown; type?: unknown }>;
}>;

type Scrobble = Readonly<{
  metadata: ScrobbleMetadata;
  /** Whose play it was, when the server says */
  account?: ScrobbleAccount;
}>;

const parsePlexPayload = async (c: Context): Promise<PlexPayload> => {
  try {
    const formData = await c.req.formData();
    const payloadJson = formData.get('payload');

    if (!payloadJson) {
      throw new HTTPException(400, {
        message: 'No payload found',
      });
    }

    try {
      return JSON.parse(payloadJson.toString()) as PlexPayload;
    } catch {
      throw new HTTPException(400, {
        message: 'Failed to parse payload',
      });
    }
  } catch (error) {
    if (error instanceof HTTPException) {
      throw error;
    }

    console.error('Failed to process Plex scrobble:', error);

    throw new HTTPException(500, {
      message: 'Failed to process Plex scrobble',
    });
  }
};

const isEpisodeScrobble = (payload: PlexPayload) =>
  payload.event === PLEX_SCROBBLE_EVENT &&
  payload.Metadata?.type === 'episode' &&
  payload.Metadata.librarySectionType === 'show';

/** Null for anything that isn't a watched episode: answered 200 and ignored. */
const adapters: Record<
  ScrobbleProvider,
  (c: Context) => Promise<Scrobble | null>
> = {
  plex: async (c) => {
    const payload = await parsePlexPayload(c);
    if (!isEpisodeScrobble(payload)) {
      return null;
    }
    const metadata = v.safeParse(PlexMetadataSchema, payload.Metadata);
    if (!metadata.success) {
      throw new HTTPException(400, { message: 'Invalid episode metadata' });
    }
    const { id, title } = payload.Account ?? {};
    return {
      ...(typeof id === 'number' && {
        account: { id, title: String(title ?? '').slice(0, 100) },
      }),
      metadata: { plex: metadata.output },
    };
  },
};

const isScrobbleProvider = (provider: string): provider is ScrobbleProvider =>
  Object.hasOwn(adapters, provider);

const findValidToken = async (token: string, provider: string) => {
  const webhookToken = await findWebhookToken(token);

  if (!webhookToken || webhookToken.type !== provider) {
    throw new HTTPException(401, {
      message: 'Invalid token',
    });
  }

  return webhookToken;
};

/**
 * Media servers send no API key: the edge passes a request only when its token
 * is in this provider's KeyValueStore (infra/apiEdgeInjection.ts). The token
 * row is read before the body, so a call that skips the edge (the function's
 * own URL) gets only a 401 without a token someone holds.
 */
app.post('/provider/:provider', async (c) => {
  const provider = c.req.param('provider');
  if (!isScrobbleProvider(provider)) {
    return c.notFound();
  }

  const token = c.req.query('token');
  if (!token) {
    return c.json({ error: 'Missing token' }, 400);
  }

  const webhookToken = await findValidToken(token, provider);
  const scrobble = await adapters[provider](c);
  if (!scrobble) {
    return c.json({ message: 'OK' });
  }

  await recordScrobbleReceived(webhookToken.token, scrobble.account);

  // Paused, or someone else's play: acknowledged, not marked
  if (
    webhookToken.paused ||
    (webhookToken.onlyAccount &&
      webhookToken.onlyAccount.id !== scrobble.account?.id)
  ) {
    return c.json({ message: 'OK' });
  }

  const { metadata } = scrobble;

  try {
    await sendMessage(Resource.ScrobbleQueue.url, {
      metadata,
      userId: webhookToken.userId,
    } satisfies ScrobbleEvent);
  } catch (error) {
    console.error(`Failed to queue ${provider} scrobble:`, error);

    throw new HTTPException(500, {
      message: 'Failed to process scrobble',
    });
  }

  // Don't log the full payload: it contains account/server details
  console.log(
    `[SUCCESS] Scrobble queued | User: ${webhookToken.userId} | Provider: ${provider}`,
  );

  return c.json({ message: 'OK' });
});

export default app;
