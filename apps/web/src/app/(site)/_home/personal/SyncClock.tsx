'use client';

import { formatClock } from '@/lib/format/clock';
import { useLoadedNow } from '@/lib/format/useLoadedNow';
import { viewerTimeZone } from '@/lib/format/viewerZone';

/**
 * Viewer-zoned HH:mm for quiet sync summaries: stays invisible with a fixed
 * UTC placeholder during SSR/hydration, then renders the viewer's clock.
 */
export default function SyncClock({ at }: Readonly<{ at: number }>) {
  const loaded = useLoadedNow();
  if (loaded === null) {
    return (
      <span aria-hidden="true" className="invisible">
        {formatClock(at, 'UTC')}
      </span>
    );
  }
  return <>{formatClock(at, viewerTimeZone())}</>;
}
