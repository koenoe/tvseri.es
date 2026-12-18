'use client';

import { createContext } from 'react';

/**
 * Sync now was pressed, its answer still to come: the pass says Syncing now
 * at once. Called in the press's own transition, so it lasts until the
 * server's page says it, or says why not.
 */
export const SyncStartContext = createContext<() => void>(() => undefined);
