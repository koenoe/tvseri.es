import { vValidator } from '@hono/valibot-validator';
import {
  SCROBBLE_PROVIDERS,
  type ScrobbleProvider,
} from '@tvseri.es/constants';
import {
  UpdateWebhookSettingsSchema,
  type WebhookStatus,
  type WebhookToken,
} from '@tvseri.es/schemas';
import { type Context, Hono } from 'hono';
import { HTTPException } from 'hono/http-exception';

import { stampAppConnected } from '@/lib/db/user';
import { getMarksByProvider } from '@/lib/db/watched';
import {
  deleteWebhookToken,
  ensureEdgeKey,
  findWebhookTokenByUserAndType,
  generateWebhookToken,
  updateWebhookSettings,
} from '@/lib/db/webhooks';
import { requireAuth, type Variables } from '@/middleware/auth';

const app = new Hono<{ Variables: Variables }>();

const TYPE_PATH = `/type/:type{${SCROBBLE_PROVIDERS.join('|')}}`;

// The path pattern only matches a provider, but Hono can't infer that from a
// built string
const providerParam = (c: Context) => c.req.param('type') as ScrobbleProvider;

app.get(TYPE_PATH, requireAuth(), async (c) => {
  const { user } = c.get('auth');
  const webhookToken = await findWebhookTokenByUserAndType({
    type: providerParam(c),
    userId: user.id,
  });

  return c.json({
    token: webhookToken?.token ?? null,
  });
});

/** An existing token is revoked */
app.post(TYPE_PATH, requireAuth(), async (c) => {
  const { user } = c.get('auth');
  const webhookToken = await generateWebhookToken({
    type: providerParam(c),
    userId: user.id,
  });
  await stampAppConnected(user);

  return c.json({ token: webhookToken.token }, 201);
});

/** Plex marks carry this watch provider name (lambdas/scrobble.ts) */
const PROVIDER_NAMES: Record<ScrobbleProvider, string> = { plex: 'Plex' };

const toStatus = async (
  webhookToken: WebhookToken,
  provider: ScrobbleProvider,
): Promise<WebhookStatus> => {
  const [urlWorks, marks] = await Promise.all([
    // A token from before the edge check gets its key here (once)
    ensureEdgeKey(webhookToken),
    getMarksByProvider({
      providerName: PROVIDER_NAMES[provider],
      userId: webhookToken.userId,
    }),
  ]);

  return {
    connected: true,
    createdAt: webhookToken.createdAt,
    lastAccount: webhookToken.lastAccount ?? null,
    lastReceivedAt: webhookToken.lastReceivedAt ?? null,
    onlyAccount: webhookToken.onlyAccount ?? null,
    paused: webhookToken.paused === true,
    recent: marks.recent,
    urlWorks,
    week: marks.week,
  };
};

app.get(`${TYPE_PATH}/status`, requireAuth(), async (c) => {
  const { user } = c.get('auth');
  const provider = providerParam(c);
  const webhookToken = await findWebhookTokenByUserAndType({
    type: provider,
    userId: user.id,
  });

  return c.json(
    webhookToken
      ? await toStatus(webhookToken, provider)
      : ({ connected: false } satisfies WebhookStatus),
  );
});

app.patch(
  TYPE_PATH,
  requireAuth(),
  vValidator('json', UpdateWebhookSettingsSchema),
  async (c) => {
    const { user } = c.get('auth');
    const provider = providerParam(c);
    const updated = await updateWebhookSettings({
      ...c.req.valid('json'),
      type: provider,
      userId: user.id,
    }).catch((error: unknown) => {
      if (error instanceof Error && error.message === 'UnknownAccount') {
        throw new HTTPException(400, {
          message: 'Only the account of the last scrobble can be chosen',
        });
      }
      throw error;
    });

    if (!updated) {
      return c.json({ message: 'Not connected', status: 404 }, 404);
    }

    return c.json(await toStatus(updated, provider));
  },
);

/**
 * Disconnect: the URL stops working; what's marked stays, and so does
 * Finish setting up's history part (stamped here for a member who
 * connected before the stamp existed)
 */
app.delete(TYPE_PATH, requireAuth(), async (c) => {
  const { user } = c.get('auth');
  if (await deleteWebhookToken({ type: providerParam(c), userId: user.id })) {
    await stampAppConnected(user);
  }
  return c.json({ message: 'OK' });
});

export default app;
