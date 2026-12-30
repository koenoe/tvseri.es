import { FOCUSABLE } from './focusable';

/**
 * A part that leaves with the focus in it (its × or answer pressed): focus
 * moves on to the next control after it that takes focus (one hidden at
 * this width doesn't), where Tab would have taken it, rather than falling
 * to the page
 */
export const focusPast = (part: HTMLElement) => {
  if (!part.contains(document.activeElement)) {
    return;
  }
  for (const control of document.querySelectorAll<HTMLElement>(FOCUSABLE)) {
    const after =
      !part.contains(control) &&
      Boolean(
        part.compareDocumentPosition(control) &
          Node.DOCUMENT_POSITION_FOLLOWING,
      );
    if (after) {
      control.focus({ preventScroll: true });
      if (document.activeElement === control) {
        return;
      }
    }
  }
};
