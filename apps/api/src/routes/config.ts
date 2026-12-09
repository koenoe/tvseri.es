import { Hono } from 'hono';

import { readAppConfig } from '@/lib/db/appConfig';
import { cacheHeader } from '@/utils/cacheHeader';

const app = new Hono();

// The native apps' config record: cached forever at CloudFront and purged on edit
app.get('/', async (c) => {
  c.header('Cache-Control', cacheHeader('configOrigin'));
  return c.json(await readAppConfig());
});

export default app;
