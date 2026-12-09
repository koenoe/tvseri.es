import { DOT_SEGMENT_SOURCE } from './dotSegment';

/**
 * The admin routes the dashboard calls with a Bearer token instead of the
 * API key (the routes check the token themselves, `requireAuthAdmin`): read-only
 * metrics only (`GET`/`HEAD`). `AppConfig` is updated via IAM (`pnpm app-config`),
 * not over HTTP, so no write route is exposed without the API key. Shared by the
 * CloudFront viewer-request function (infra/apiEdgeInjection.ts) and the Lambda
 * middleware (apps/api/src/middleware/apiKey.ts) so they can't drift. Regex sources
 * are strings because the edge function is built from them.
 */
export const DASHBOARD_ROUTES = {
  dotSegmentSource: DOT_SEGMENT_SOURCE,
  routes: [
    {
      methods: ['GET', 'HEAD'],
      pathSource:
        '^\\/metrics\\/(api|web-vitals\\/(summary|routes|countries))(\\/|$)',
    },
  ],
} as const;
