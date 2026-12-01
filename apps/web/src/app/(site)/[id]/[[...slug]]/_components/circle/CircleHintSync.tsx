'use client';

import { CircleIdsSchema } from '@tvseri.es/schemas';
import { useEffect } from 'react';
import * as v from 'valibot';

import { readDisplayUsername } from '@/auth/displayUsername';
import { browserStorage } from '@/lib/browserStorage';
import { syncCircleHint } from '@/lib/circle/circleHint';

/** The circle's show ids (`/api/me/circle-ids`); anything else fails the refresh */
async function fetchCircleIds(): Promise<ReadonlyArray<number>> {
  const response = await fetch('/api/me/circle-ids');
  if (!response.ok) {
    throw new Error(`circle ids ${response.status}`);
  }
  return v.parse(CircleIdsSchema, await response.json()).ids;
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
