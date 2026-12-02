'use client';

import { useCallback, useRef, useState } from 'react';
import { flushSync } from 'react-dom';

type TriggerRef = (node: HTMLElement | null) => void;

/**
 * Which confirm row is open, and focus back on its trigger on Cancel and once
 * its action is done, as the row's buttons leave with it (WCAG 2.4.3).
 * `trigger(key)` is a stable ref per key, so a trigger hidden while asking is
 * found again when it returns.
 */
export default function useConfirm<K extends string>() {
  const [asking, setAsking] = useState<K | null>(null);
  const triggers = useRef(new Map<K, HTMLElement>());
  const refs = useRef(new Map<K, TriggerRef>());

  const trigger = useCallback((key: K): TriggerRef => {
    const known = refs.current.get(key);
    if (known) {
      return known;
    }
    const ref: TriggerRef = (node) => {
      if (node) {
        triggers.current.set(key, node);
      }
    };
    refs.current.set(key, ref);
    return ref;
  }, []);

  /**
   * Shuts the row, focus on its trigger; `focusId` instead when the action
   * takes the trigger away (a disconnect: the card's toggle)
   */
  const close = (focusId?: string) => {
    const key = asking;
    // Committed now, so a trigger hidden while asking is back to take focus
    flushSync(() => setAsking(null));
    const target = focusId
      ? document.getElementById(focusId)
      : key !== null
        ? triggers.current.get(key)
        : null;
    target?.focus();
  };
  const cancel = () => close();

  return { ask: setAsking, asking, cancel, close, trigger };
}
