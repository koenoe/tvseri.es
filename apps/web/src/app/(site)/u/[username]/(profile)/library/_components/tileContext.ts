'use client';

import type { LibraryShelf } from '@tvseri.es/schemas';
import { createContext, use } from 'react';

import type { SelectionStore } from '../_lib/selection';
import type { LeaveHow, LeaveReason } from '../_lib/useShelfTiles';

export type TileContextValue = Readonly<{
  owner: boolean;
  shelf: LibraryShelf;
  selection: SelectionStore;
  /** A click in select mode: toggles, Shift adds the run */
  pick: (id: number, range: boolean) => void;
  /** A phone's long-press: starts select mode with this tile; null where there is no Select */
  longPress: ((id: number) => void) | null;
  /** The tile's show left the shelf (the Remote's H, W or F, or N finishing it) */
  leave: (id: number, reason: LeaveReason, how?: LeaveHow) => void;
}>;

export const TileContext = createContext<TileContextValue | null>(null);

export function useTileContext(): TileContextValue {
  const value = use(TileContext);
  if (!value) {
    throw new Error('Library tiles need their grid');
  }
  return value;
}
