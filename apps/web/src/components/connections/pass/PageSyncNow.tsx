'use client';

import { useId } from 'react';

import LocalMoment from '../LocalMoment';
import { useManualSync } from '../ManualSyncContext';
import ServiceConnectActions from '../ServiceConnectActions';
import SyncNow from '../SyncNow';

/** The disabled Sync now beside the reason: nothing to do on a press */
const noop = () => undefined;

/**
 * The page's Sync now. A manual-sync service's goes through the extension:
 * where this browser can't take it (none, one too old, a browser it can't
 * run in), what's needed takes its place. Ten minutes after a sync, when it
 * can go again sits under it as its description.
 */
export default function PageSyncNow({
  syncing,
}: Readonly<{ syncing: boolean }>) {
  const manual = useManualSync();
  const againId = useId();
  if (
    manual !== null &&
    manual.extension !== 'present' &&
    manual.extension !== 'checking'
  ) {
    return (
      <ServiceConnectActions
        extension={manual.extension}
        label="Sync now"
        onConnect={noop}
        pending={false}
        verb="sync"
      />
    );
  }
  const againAt = manual?.againAt ?? null;
  return (
    <span className="flex shrink-0 flex-col items-end gap-1.5">
      <SyncNow
        describedBy={againAt === null ? undefined : againId}
        scope={null}
        syncing={syncing}
      />
      {againAt === null ? null : (
        <span className="text-caption text-white/60 tabular-nums" id={againId}>
          <LocalMoment at={againAt} prefix="Again " style="at" />
        </span>
      )}
    </span>
  );
}
