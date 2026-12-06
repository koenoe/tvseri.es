import { timingSafeEqual } from 'node:crypto';
import {
  DASHBOARD_ROUTES,
  SCROBBLE_WEBHOOK_PATH_SOURCE,
  WEBHOOK_TOKEN_PATTERN_SOURCE,
} from '@tvseri.es/constants';
import type { MiddlewareHandler } from 'hono';
import { Resource } from 'sst';

import type { Variables } from './auth';

// Read on first request: no module reads a linked resource at import
let apiKey: Buffer | undefined;
const expectedKey = () => {
  apiKey ??= Buffer.from(Resource.ApiKey.value);
  return apiKey;
};

// The dashboard's admin routes (they verify the Bearer token themselves)
const DASHBOARD: ReadonlyArray<
  Readonly<{ methods: readonly string[]; path: RegExp }>
> = DASHBOARD_ROUTES.routes.map(({ methods, pathSource }) => ({
  methods,
  path: new RegExp(pathSource),
}));
const DOT_SEGMENT = new RegExp(DASHBOARD_ROUTES.dotSegmentSource, 'i');

// Scrobble webhooks (the route checks the token itself)
const SCROBBLE_WEBHOOK_PATH = new RegExp(SCROBBLE_WEBHOOK_PATH_SOURCE);
const WEBHOOK_TOKEN = new RegExp(WEBHOOK_TOKEN_PATTERN_SOURCE);

const isApiKeyValid = (value: string | undefined) => {
  if (!value) {
    return false;
  }
  const provided = Buffer.from(value);
  const expected = expectedKey();
  return (
    provided.length === expected.length && timingSafeEqual(provided, expected)
  );
};

/**
 * Requires the API key, mirroring the CloudFront viewer-request function in
 * infra/apiEdgeInjection.ts exactly, so the Lambda Function URL can't be called directly
 * without it. Traffic through CloudFront already passed the same check.
 *
 * Allowed without the key: OPTIONS, a Bearer token on the dashboard's
 * routes with each one's methods (GET/HEAD on the metrics, PUT on the
 * config record), and POST on the scrobble webhook route with a
 * well-formed `token` (the edge checked it against the KeyValueStore; the
 * route looks it up before it reads the body).
 */
export const requireApiKey = (): MiddlewareHandler<{
  Variables: Variables;
}> => {
  return async (c, next) => {
    const method = c.req.method;

    if (method === 'OPTIONS' || isApiKeyValid(c.req.header('x-api-key'))) {
      return next();
    }

    const path = c.req.path;
    const isDashboard =
      Boolean(c.req.header('authorization')?.startsWith('Bearer ')) &&
      !DOT_SEGMENT.test(path) &&
      DASHBOARD.some(
        (route) => route.methods.includes(method) && route.path.test(path),
      );

    const isScrobbleWebhook =
      method === 'POST' &&
      SCROBBLE_WEBHOOK_PATH.test(path) &&
      WEBHOOK_TOKEN.test(c.req.query('token') ?? '');

    if (isDashboard) {
      // The route's admin guard then takes only the dashboard's token
      c.set('dashboardOnly', true);
      return next();
    }
    if (isScrobbleWebhook) {
      return next();
    }

    return c.text('Unauthorized', 401);
  };
};
