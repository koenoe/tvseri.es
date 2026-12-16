import { type RefObject, useCallback, useRef } from 'react';
import { flushSync } from 'react-dom';

import {
  openedFromKeyboard,
  quietFocus,
} from '@/components/ui/dialog/focusReturn';
import { FOCUSABLE } from '@/lib/a11y/focusable';

/** Marks the element that takes focus when its stage swaps in */
const STAGE_FOCUS = '[data-stage-focus]';

/**
 * The focus card swaps whole stages (its answers, a picker), and the press
 * that swaps leaves with its stage, so focus would fall to the page: it goes
 * to the arriving stage's `data-stage-focus` element instead (the picker's
 * question, or the button that opened it on the way back), or its first
 * control when that button is gone (the series' seasons arrived and fit as
 * buttons). With the ring after a key, quietly after a pointer, and without
 * scrolling a pointer press.
 */
export default function useStageFocus<T extends HTMLElement>(): Readonly<{
  ref: RefObject<T | null>;
  swap: (trigger: Element, update: () => void) => void;
}> {
  const ref = useRef<T>(null);
  const swap = useCallback((trigger: Element, update: () => void) => {
    const ring = openedFromKeyboard(trigger);
    // the arriving stage is in the DOM once this returns
    flushSync(update);
    const target =
      ref.current?.querySelector<HTMLElement>(STAGE_FOCUS) ??
      ref.current?.querySelector<HTMLElement>(FOCUSABLE);
    if (!target) {
      return;
    }
    target.focus({ preventScroll: !ring });
    if (!ring) {
      quietFocus(target);
    }
  }, []);
  return { ref, swap };
}
