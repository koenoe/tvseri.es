import { MOVE_EASE_CSS, MOVE_MS } from './springs';

/** Marks a block that slides when the one above it changes height */
export const FOLLOWS = 'data-follows';

/** The marked blocks on the page (`FOLLOWS`) */
export const followers = () =>
  document.querySelectorAll<HTMLElement>(`[${FOLLOWS}]`);

/**
 * What comes after `el` in the page: its next siblings, then its parents'
 * next siblings, up to the body (a card leaving Home's column: the column's
 * rows under it, then what follows the column)
 */
export function after(el: Element): HTMLElement[] {
  const out: HTMLElement[] = [];
  for (
    let node: Element | null = el;
    node && node !== document.body;
    node = node.parentElement
  ) {
    for (
      let next = node.nextElementSibling;
      next;
      next = next.nextElementSibling
    ) {
      if (next instanceof HTMLElement) {
        out.push(next);
      }
    }
  }
  return out;
}

const MOVE_TIMING = { duration: MOVE_MS, easing: MOVE_EASE_CSS } as const;

const sliding = new WeakMap<Element, Animation>();

/**
 * A block changed height (the wallet's reorder, Home's setup card closing):
 * of `blocks`, what sits under it (overlapping it across and starting at or
 * below `area.bottom`, the block's new bottom) slides from where it was by
 * `delta` (old height minus new) to its place, on `move`. Translate only; a
 * block caught mid-slide starts from where it is drawn. Reduced motion: it
 * is just there.
 */
export function slideBelow(
  blocks: Iterable<HTMLElement>,
  area: Readonly<{ bottom: number; left: number; right: number }>,
  delta: number,
  reduced: boolean,
) {
  if (delta === 0 || reduced) {
    return;
  }
  const moves: Array<Readonly<{ el: HTMLElement; from: number }>> = [];
  // Every read first, then every write
  for (const el of blocks) {
    const drawn = el.getBoundingClientRect();
    if (drawn.right <= area.left || drawn.left >= area.right) {
      continue;
    }
    const running = sliding.get(el);
    running?.cancel();
    const laid = running ? el.getBoundingClientRect().top : drawn.top;
    if (laid < area.bottom - 1) {
      continue;
    }
    moves.push({ el, from: delta + (drawn.top - laid) });
  }
  for (const { el, from } of moves) {
    if (typeof el.animate !== 'function') {
      continue;
    }
    sliding.set(
      el,
      el.animate(
        [{ transform: `translateY(${from}px)` }, { transform: 'none' }],
        MOVE_TIMING,
      ),
    );
  }
}
