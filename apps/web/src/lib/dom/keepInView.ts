import { REDUCED_MOTION } from '@/lib/media/breakpoints';
import { matchesNow } from '@/lib/media/useMediaQuery';

/**
 * Scrolling inside a box of its own (a popover's list, a sidebar's scroll
 * box, a sheet's body) without moving the page: `scrollIntoView` scrolls
 * every scrolling ancestor, the window too.
 */

/** The nearest ancestor that scrolls vertically on its own, if any */
export function scrollParent(node: HTMLElement): HTMLElement | null {
  let parent = node.parentElement;
  while (parent && parent !== document.body) {
    const { overflowY } = getComputedStyle(parent);
    if (overflowY === 'auto' || overflowY === 'scroll') {
      return parent;
    }
    parent = parent.parentElement;
  }
  return null;
}

/**
 * Keeps `part` inside `box`'s visible part by scrolling the box only, as
 * little as it takes; a part taller than the box shows its top
 */
export function keepInView(box: HTMLElement, part: HTMLElement): void {
  const top =
    part.getBoundingClientRect().top -
    box.getBoundingClientRect().top -
    box.clientTop +
    box.scrollTop;
  const bottom = top + part.getBoundingClientRect().height;
  if (top < box.scrollTop || bottom - top > box.clientHeight) {
    box.scrollTop = top;
  } else if (bottom > box.scrollTop + box.clientHeight) {
    box.scrollTop = bottom - box.clientHeight;
  }
}

/** The air under a part brought into view, beside its own */
const AIR = 16;

/**
 * For a part that came in taller than what it replaced: how to bring its foot
 * into view, as `progress` (0 to 1) of the part's own arrival, so both are one
 * movement. Its own box scrolls, or the page where it has none. Null where it
 * already fits, and with reduced motion, which is there at once. It lets go
 * once the viewer scrolls.
 */
export function scrollsIntoView(
  part: HTMLElement,
): ((progress: number) => void) | null {
  const box = scrollParent(part);
  const view = box?.getBoundingClientRect();
  const { bottom, top } = part.getBoundingClientRect();
  // A box can reach past the window's foot (the opened pass's panel, under
  // the floating header)
  const foot = Math.min(view?.bottom ?? window.innerHeight, window.innerHeight);
  // Taller than the view, it shows its top
  const by = Math.min(bottom + AIR - foot, top - Math.max(view?.top ?? 0, 0));
  if (by <= 0) {
    return null;
  }
  const scroller = box ?? window;
  const now = () => (box ? box.scrollTop : window.scrollY);
  const from = now();
  const to = (y: number) => scroller.scrollTo({ behavior: 'instant', top: y });
  if (matchesNow(REDUCED_MOTION)) {
    to(from + by);
    return null;
  }
  let last: number | null = from;
  return (progress) => {
    // Not where it was put: the viewer's scroll, or the end of the box
    if (last === null || Math.abs(now() - last) > 1) {
      last = null;
      return;
    }
    last = from + by * progress;
    to(last);
  };
}
