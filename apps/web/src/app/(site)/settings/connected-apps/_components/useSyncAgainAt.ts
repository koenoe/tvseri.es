'use client';

import { manualSyncAgainAt } from '@tvseri.es/schemas';
import { useEffect, useState } from 'react';

import { useLoadedNow } from '../../_components/useLoadedNow';

/**
 * When a manual-sync service may sync again (ten minutes after its last
 * full sync, as the API holds it); null when it may now. Unknown on the
 * server and in the hydration pass (null), then from the page's clock,
 * read again when the wait is over.
 */
export default function useSyncAgainAt(
  lastSyncedAt: number | null,
): number | null {
  const loaded = useLoadedNow();
  const [now, setNow] = useState<number | null>(null);
  const reading = now ?? loaded;
  const againAt =
    reading === null ? null : manualSyncAgainAt(lastSyncedAt, reading);
  // The end of the wait is a moment on the clock: an effect's timer
  useEffect(() => {
    if (againAt === null) {
      return;
    }
    const timer = setTimeout(
      () => setNow(Date.now()),
      Math.max(0, againAt - Date.now()),
    );
    return () => clearTimeout(timer);
  }, [againAt]);
  return againAt;
}
