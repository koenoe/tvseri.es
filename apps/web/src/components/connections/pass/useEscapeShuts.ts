'use client';

import { useEffect } from 'react';

/** Esc belongs to what holds it: a dialog, a menu, a box with words in it */
const takesEscape = (target: EventTarget | null) =>
  document.querySelector('dialog[open], [popover]:popover-open') !== null ||
  (target instanceof HTMLInputElement && target.value !== '');

/** Esc puts the open pass back */
export default function useEscapeShuts(open: boolean, shut: () => void): void {
  useEffect(() => {
    if (!open) {
      return;
    }
    const onKey = (event: KeyboardEvent) => {
      if (
        event.key === 'Escape' &&
        !event.defaultPrevented &&
        !takesEscape(event.target)
      ) {
        shut();
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, shut]);
}
