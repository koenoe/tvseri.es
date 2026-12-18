'use client';

import { type RefCallback, useCallback, useRef } from 'react';

import { takeOwedFocus } from '../appToggleId';
import { useRailPairingTarget } from '../rail/RailPairing';
import type usePairing from '../usePairing';

type Pairing = ReturnType<typeof usePairing>;

/**
 * A row's code: without a rail (the welcome, `passes-spec` w2) the confirm
 * card takes the row's place; with one it shows there. Either way Cancel
 * brings the row's button back with focus on it.
 */
export default function useInlinePairing(pairing: Pairing): Readonly<{
  /** The pairing to hand the card: its Cancel returns focus to the row */
  pairing: Pairing;
  /** On the row */
  rowRef: RefCallback<HTMLElement>;
  /** The card stands in the row's place */
  shown: boolean;
}> {
  const target = useRailPairingTarget();
  const returning = useRef(false);
  const { cancel } = pairing;
  const cancelToRow = useCallback(() => {
    returning.current = true;
    cancel();
  }, [cancel]);
  const rowRef = useCallback((node: HTMLElement | null) => {
    if (node && node.tabIndex >= 0 && returning.current) {
      returning.current = false;
      node.focus();
      return;
    }
    // A pass Disconnected comes back as this row
    return takeOwedFocus(node);
  }, []);
  const shown = target === null && pairing.code !== null;
  // The rail's card too: the row is no button while its code is out, so
  // focus waits for the button to come back
  return {
    pairing:
      pairing.code === null ? pairing : { ...pairing, cancel: cancelToRow },
    rowRef,
    shown,
  };
}
