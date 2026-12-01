'use client';

import { CircleIdsSchema } from '@tvseri.es/schemas';
import { useEffect } from 'react';

import { readDisplayUsername } from '@/auth/displayUsername';
import { readAs } from '@/lib/api/readAs';
import { browserStorage } from '@/lib/browserStorage';
import { syncCircleHint } from '@/lib/circle/circleHint';

/** The circle's show ids (`/api/me/circle-ids`); anything else fails the refresh */
async function fetchCircleIds(): Promise<ReadonlyArray<number>> {
  const circle = await readAs(fetch('/api/me/circle-ids'), CircleIdsSchema);
  if (!circle) {
    // the stored hint stays (`refreshCircleHint`)
    throw new Error('circle ids unavailable');
  }
  return circle.ids;
}

/**
 * After the page's own read of Your circle (signed in only): the hint for
 * the next show page. A stale one is fetched again, and this show is put
 * right in it (`has`), so a wrong guess costs one load. An effect: it
 * syncs browser storage, outside React, after the page has painted.
 */
export default function CircleHintSync({
  has,
  seriesId,
}: Readonly<{
  /** The page's read: the circle has the show, or null when it said nothing */
  has: boolean | null;
  seriesId: number;
}>) {
  useEffect(() => {
    const username = readDisplayUsername(document.cookie);
    if (!username) {
      return;
    }
    void syncCircleHint({
      fetchIds: fetchCircleIds,
      has,
      now: Date.now(),
      seriesId,
      storage: browserStorage(),
      username,
    });
  }, [has, seriesId]);
  return null;
}
