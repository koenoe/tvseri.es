import type { CircleIds } from '@tvseri.es/schemas';

import { apiFetch } from '@/lib/api/client';

import { viewerRoute } from '../../handlers';

/**
 * The shows the viewer's circle has (the API's circle snapshot): the show
 * page's pre-paint hint for Your circle, fetched after hydration once the
 * stored hint is older than the snapshot (`circleHint`). The proxy answers
 * 401 signed out.
 */
export const GET = viewerRoute(async (viewer) =>
  Response.json(
    await apiFetch<CircleIds>('/me/circle-ids', {
      accessToken: viewer.accessToken,
    }),
  ),
);
