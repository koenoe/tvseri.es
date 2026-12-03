import 'server-only';

import type { SeriesCircle } from '@tvseri.es/schemas';
import { unstable_rethrow } from 'next/navigation';
import { cache } from 'react';

import { getViewer } from '@/auth/viewer';
import { apiFetch } from '@/lib/api/client';

/**
 * Your circle on this show: the people the viewer follows who have it,
 * closest taste match first (`GET /me/series/:id/circle`). Null for a
 * visitor, with no call at all. A failed read is `unavailable` (as the
 * API's own, without a snapshot), never an empty circle: the page shows
 * nothing for it, asks for the hint again and corrects nothing in it.
 * Private (reads the session):
 * inside a Suspense hole only. Deduped per request, so the card's row and
 * the line share one read.
 */
export const getViewerCircle = cache(
  async (seriesId: number): Promise<SeriesCircle | null> => {
    const viewer = await getViewer();
    if (!viewer) {
      return null;
    }
    try {
      const circle = await apiFetch<SeriesCircle>('/me/series/:id/circle', {
        accessToken: viewer.accessToken,
        params: { id: seriesId },
      });
      // The API's next deploy sends `favourite` for `loves`: drop this with the schema's rename
      return 'people' in circle
        ? {
            people: circle.people.map((person) =>
              (person.state as string) === 'favourite'
                ? { ...person, state: 'loves' as const }
                : person,
            ),
          }
        : circle;
    } catch (error) {
      // A prerender that ends while this waits is not a failure.
      unstable_rethrow(error);
      console.error('[show] circle read failed', error);
      return { unavailable: true };
    }
  },
);
