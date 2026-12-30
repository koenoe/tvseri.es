'use client';

import { AnimatePresence, useReducedMotion } from 'motion/react';
import * as m from 'motion/react-m';
import type { ReactNode, Ref } from 'react';

import { EASE_OUT } from './ease';

/** `passes-spec` §1.9: it leaves as a row does, and comes back with a rise */
const LEAVE = { opacity: 0, scale: 0.97 } as const;
const RISE_FROM = { opacity: 0, y: 8 } as const;
const HERE = { opacity: 1, scale: 1, y: 0 } as const;
const LEAVE_TIMING = { duration: 0.14, ease: EASE_OUT } as const;
const RISE_TIMING = { duration: 0.24, ease: EASE_OUT } as const;
/** Reduced motion: a crossfade out and back, nothing slides */
const FADE_OUT = { opacity: 0 } as const;
const FADE_OUT_TIMING = { duration: 0.16, ease: EASE_OUT } as const;
const FADE_IN_TIMING = { duration: 0.22, ease: EASE_OUT } as const;

/**
 * A block of Home the member closes with its × (Finish setting up, a first
 * sync done), or that comes back when that didn't save: it leaves as what's
 * under it slides up (`useCloseSlide`, whose `box` it takes).
 */
export default function ClosableBlock({
  box,
  children,
  className,
  open,
}: Readonly<{
  box: Ref<HTMLDivElement>;
  children: ReactNode;
  className?: string;
  open: boolean;
}>) {
  const reduced = useReducedMotion() === true;
  const exit = reduced ? FADE_OUT : LEAVE;
  const transition = open
    ? reduced
      ? FADE_IN_TIMING
      : RISE_TIMING
    : reduced
      ? FADE_OUT_TIMING
      : LEAVE_TIMING;
  const initial = reduced ? FADE_OUT : RISE_FROM;
  // popLayout: the block leaves out of the flow, so what's under it moves
  // up as it fades rather than after
  return (
    <AnimatePresence initial={false} mode="popLayout">
      {open ? (
        <m.div
          animate={HERE}
          className={className}
          exit={exit}
          initial={initial}
          key="block"
          ref={box}
          transition={transition}
        >
          {children}
        </m.div>
      ) : null}
    </AnimatePresence>
  );
}
