import { vValidator } from '@hono/valibot-validator';
import {
  NotificationChoiceSchema,
  NotificationKindSchema,
} from '@tvseri.es/schemas';
import { Hono } from 'hono';
import * as v from 'valibot';

import { setKind } from '@/lib/db/notifications';
import { getNotificationSettings } from '@/lib/notify/settings';
import type { SignedInVariables } from '@/middleware/auth';

/** The app's Notifications page, behind `/me`'s `requireAuth()` */
const app = new Hono<{ Variables: SignedInVariables }>();

app.get('/', async (c) =>
  c.json(await getNotificationSettings(c.get('auth').user.id, Date.now())),
);

app.put(
  '/:kind',
  vValidator('param', v.object({ kind: NotificationKindSchema })),
  vValidator('json', NotificationChoiceSchema),
  async (c) => {
    const { kind } = c.req.valid('param');
    const { on } = c.req.valid('json');
    await setKind(c.get('auth').user.id, kind, on);
    return c.body(null, 204);
  },
);

export default app;
