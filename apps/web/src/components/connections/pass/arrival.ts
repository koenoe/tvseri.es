'use client';

import { useSyncExternalStore } from 'react';

/**
 * A pass on its way into the wallet: the press that issues it (Plex's row)
 * says so before its write, and the wallet, once its refresh brings the
 * pass, puts it in front with its page open (`passes-spec` §1.7, p3), the
 * wallet already drawn or drawn for it. Each arrival is a new object, so the
 * same app issued again arrives again.
 */
export type Arrival = Readonly<{
  id: string;
  /** Its page opens as it lands (Plex's URL, p3); a service's stays shut (s4) */
  open: boolean;
}>;

let arriving: Arrival | null = null;
const listeners = new Set<() => void>();

const emit = () => {
  for (const listener of listeners) {
    listener();
  }
};

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

const read = () => arriving;
const none = () => null;

export const expectArrival = (
  id: string,
  { open = true }: Readonly<{ open?: boolean }> = {},
) => {
  arriving = { id, open };
  emit();
};

/** Its write failed: nothing comes */
export const cancelArrival = (id: string) => {
  if (arriving?.id === id) {
    arriving = null;
    emit();
  }
};

/** It landed in a wallet: later wallets (another visit) keep their own front */
export const arrived = (arrival: Arrival) => {
  if (arriving === arrival) {
    arriving = null;
    emit();
  }
};

export const useArrival = (): Arrival | null =>
  useSyncExternalStore(subscribe, read, none);
