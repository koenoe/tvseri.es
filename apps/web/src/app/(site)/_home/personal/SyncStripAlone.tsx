import type { ReactNode } from 'react';

import { SYNC_STRIP_ALONE, SYNC_STRIP_ALONE_WIDTH } from './continueLayout';

/**
 * A first sync's strip without Continue watching: it takes that row's
 * place at the top of Home's column, at the side column's width. Its
 * placeholder is the same box (`SyncStripGhost` inside).
 */
export default function SyncStripAlone({
  children,
}: Readonly<{ children: ReactNode }>) {
  return (
    <div className={SYNC_STRIP_ALONE} data-slot="sync-strip-alone">
      <div className={SYNC_STRIP_ALONE_WIDTH}>{children}</div>
    </div>
  );
}
