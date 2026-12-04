import 'server-only';

import type { SeriesCircle } from '@tvseri.es/schemas';
import { unstable_rethrow } from 'next/navigation';
import { cache } from 'react';

import { cookieViewer, type ViewerContext } from '@/auth/viewerContext';
import { apiFetch } from '@/lib/api/client';

/**
 * Your circle on this show: the people the viewer follows who have it,
 * closest taste match first (`GET /me/series/:id/circle`). Null for a
 * visitor, with no call at all. A failed read is `unavailable` (as the
 * API's own, without a snapshot), never an empty circle: the page shows
 * nothing for it, asks for the hint again and corrects nothing in it.
 */
export async function circleFor(
  ctx: ViewerContext | null,
  seriesId: number,
): Promise<SeriesCircle | null> {
  if (!ctx) {
    return null;
  }
  try {
    return await apiFetch<SeriesCircle>('/me/series/:id/circle', {
      accessToken: ctx.accessToken,
      params: { id: seriesId },
    });
  } catch (error) {
    // A prerender that ends while this waits is not a failure.
    unstable_rethrow(error);
    console.error('[show] circle read failed', error);
    return { unavailable: true };
  }
}

/**
 * `circleFor` the cookie's viewer. Private (reads the session): inside a
 * Suspense hole only. Deduped per request, so the card's row and the line
 * share one read.
 */
export const getViewerCircle = cache(
  async (seriesId: number): Promise<SeriesCircle | null> =>
    circleFor(await cookieViewer(), seriesId),
);
