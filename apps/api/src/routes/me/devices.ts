import { vValidator } from '@hono/valibot-validator';
import { RegisterDeviceSchema, RemoveDeviceSchema } from '@tvseri.es/schemas';
import { Hono } from 'hono';

import { registerDevice, removeDevice } from '@/lib/db/notifications';
import type { SignedInVariables } from '@/middleware/auth';

/**
 * The phones a member is told things on, behind `/me`'s `requireAuth()`. The
 * app registers at every launch once iOS allows it. The token goes in the
 * body, never in a URL: whoever has it knows the member's phone.
 */
const app = new Hono<{ Variables: SignedInVariables }>();

app.put('/', vValidator('json', RegisterDeviceSchema), async (c) => {
  await registerDevice(c.get('auth').user.id, c.req.valid('json'), Date.now());
  return c.body(null, 204);
});

app.post('/remove', vValidator('json', RemoveDeviceSchema), async (c) => {
  await removeDevice(c.get('auth').user.id, c.req.valid('json').token);
  return c.body(null, 204);
});

export default app;
