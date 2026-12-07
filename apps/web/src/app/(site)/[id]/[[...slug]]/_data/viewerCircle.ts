import 'server-only';

import type { SeriesCircle } from '@tvseri.es/schemas';
import { cache } from 'react';

import { cookieViewer } from '@/auth/viewerContext';
import { circleFor } from '@/lib/series/viewerCircle';

export { circleFor };

/**
 * `circleFor` the cookie's viewer. Private (reads the session): inside a
 * Suspense hole only. Deduped per request, so the card's row and the line
 * share one read.
 */
export const getViewerCircle = cache(
  async (seriesId: number): Promise<SeriesCircle | null> =>
    circleFor(await cookieViewer(), seriesId),
);
