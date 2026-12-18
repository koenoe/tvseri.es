import { flushSync } from 'react-dom';

import { slideBelow } from '@/components/motion/slideBelow';
import { REDUCED_MOTION } from '@/lib/media/breakpoints';
import { matchesNow } from '@/lib/media/useMediaQuery';

/**
 * A change inside one of an opened pass's blocks: the block takes its new
 * height at once and the ones under it slide to their places, so nothing
 * but translate moves
 */
export function changeBlock(block: HTMLElement | null, change: () => void) {
  if (!block) {
    change();
    return;
  }
  const before = block.offsetHeight;
  flushSync(change);
  const under: HTMLElement[] = [];
  for (
    let next = block.nextElementSibling;
    next;
    next = next.nextElementSibling
  ) {
    if (next instanceof HTMLElement) {
      under.push(next);
    }
  }
  slideBelow(
    under,
    block.getBoundingClientRect(),
    before - block.offsetHeight,
    matchesNow(REDUCED_MOTION),
  );
}
