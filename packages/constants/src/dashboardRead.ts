import { DOT_SEGMENT_SOURCE } from './dotSegment';

/**
 * Dashboard read-only admin routes are called with a Bearer token instead of the
 * API key. Shared by the CloudFront viewer-request function (infra/apiEdgeInjection.ts) and
 * the Lambda middleware (apps/api/src/middleware/apiKey.ts) so they can't drift.
 * Regex sources are strings because the edge function is built from them.
 */
export const DASHBOARD_READ = {
  dotSegmentSource: DOT_SEGMENT_SOURCE,
  methods: ['GET', 'HEAD'],
  pathSource:
    '^\\/metrics\\/(api|web-vitals\\/(summary|routes|countries))(\\/|$)',
} as const;
