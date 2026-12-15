'use client';

import { createContext, use } from 'react';

import type { ExtensionCheck } from '@/lib/extension/extension';

/**
 * A manual-sync service's Sync now (Disney+): it goes through the
 * extension, which renews the sign-in in the member's browser. The panel
 * provides it while the service is linked; elsewhere there is none, and
 * Sync now is the server's own.
 */
export type ManualSync = Readonly<{
  /**
   * Ten minutes after a full sync, when it may sync again (the API refuses
   * sooner); null when it may now
   */
  againAt: number | null;
  /** The extension in this browser */
  extension: ExtensionCheck;
  /** A Sync now is on its way through the extension */
  pending: boolean;
  /** Sync now; `since` is the first sync's How far back (null: everything) */
  sync: (since: number | null) => void;
}>;

export const ManualSyncContext = createContext<ManualSync | null>(null);

export const useManualSync = (): ManualSync | null => use(ManualSyncContext);
