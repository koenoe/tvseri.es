import { Hono } from 'hono';

import { readAppConfig } from '@/lib/db/appConfig';
import { cacheHeader } from '@/utils/cacheHeader';

const app = new Hono();

// The native apps' config record: the same for everyone and nothing secret
app.get('/', async (c) => {
  c.header('Cache-Control', cacheHeader('config'));
  return c.json(await readAppConfig());
});

export default app;
