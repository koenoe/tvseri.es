'use client';

import { EASE_OUT_CSS } from '@/components/motion/ease';
import { REDUCED_MOTION } from '@/lib/media/breakpoints';
import { matchesNow } from '@/lib/media/useMediaQuery';

/**
 * The static flash between channels: scan lines
 * from 85% to 0 in 300ms, easing out, opacity only. Reduced motion skips it:
 * the caption still says which channel is on.
 */
export function zap(element: HTMLElement | null) {
  if (!element || matchesNow(REDUCED_MOTION)) {
    return;
  }
  element.animate([{ opacity: 0.85 }, { opacity: 0 }], {
    duration: 300,
    easing: EASE_OUT_CSS,
  });
}
