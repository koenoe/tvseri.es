'use client';

import type { ConnectionService, ConnectionStatus } from '@tvseri.es/schemas';

import useSyncRefresh from '@/components/connections/useSyncRefresh';

/**
 * While a first sync runs, Home joins the cards' one status poll
 * (`useSyncRefresh`): an answer that moves redraws Home, so the strip's
 * count rolls and each series it finds lands. Renders nothing.
 */
export default function SyncStripPoll({
  service,
  sync,
}: Readonly<{ service: ConnectionService; sync: ConnectionStatus['sync'] }>) {
  useSyncRefresh(service, sync);
  return null;
}
