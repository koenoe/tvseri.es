import { useReducedMotion } from 'motion/react';
import { useCallback, useLayoutEffect, useRef } from 'react';

import { focusPast } from '@/lib/a11y/focusPast';

import { after, slideBelow } from './slideBelow';

type Area = Readonly<{ bottom: number; left: number; right: number }>;

type Closing = Readonly<{
  area: Area;
  /** What comes after the block, each where it was drawn */
  tops: ReadonlyArray<readonly [HTMLElement, number]>;
}>;

/** The block's height with its column's gap under it: what opens again */
const spanOf = (block: HTMLElement) => {
  const gap = block.parentElement
    ? Number.parseFloat(getComputedStyle(block.parentElement).rowGap) || 0
    : 0;
  return block.getBoundingClientRect().height + gap;
};

/**
 * What's under a block that closes (`ClosableBlock`) slides up to its new
 * place, and back down when it opens again. `closing` is called just before
 * the close, while everything is still where it was: each block moves by
 * its own shift, as a grid beside the closed one may not close by all of it,
 * and focus on the × moves on past the block.
 */
export default function useCloseSlide(open: boolean) {
  const reduced = useReducedMotion() === true;
  const box = useRef<HTMLDivElement | null>(null);
  const before = useRef<Closing | null>(null);
  // Never the block's first paint
  const wasOpen = useRef(open);
  // A layout effect: what's under the block is read where it now lies,
  // before that paints, and slides from where it was
  useLayoutEffect(() => {
    const pending = before.current;
    before.current = null;
    const back = open && !wasOpen.current;
    wasOpen.current = open;
    if (back && box.current) {
      const { bottom, left, right } = box.current.getBoundingClientRect();
      const span = spanOf(box.current);
      slideBelow(after(box.current), { bottom, left, right }, -span, reduced);
      return;
    }
    if (open || !pending) {
      return;
    }
    // Every read first: the slides then start together
    const byShift = new Map<number, HTMLElement[]>();
    for (const [el, top] of pending.tops) {
      const shift = Math.round(top - el.getBoundingClientRect().top);
      byShift.set(shift, [...(byShift.get(shift) ?? []), el]);
    }
    for (const [shift, blocks] of byShift) {
      slideBelow(blocks, pending.area, shift, reduced);
    }
  }, [open, reduced]);
  const closing = useCallback(() => {
    const block = box.current;
    if (!block) {
      return;
    }
    focusPast(block);
    const { left, right, top } = block.getBoundingClientRect();
    before.current = {
      area: { bottom: top, left, right },
      tops: after(block).map((el) => [el, el.getBoundingClientRect().top]),
    };
  }, []);
  return { box, closing };
}
