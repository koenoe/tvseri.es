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
