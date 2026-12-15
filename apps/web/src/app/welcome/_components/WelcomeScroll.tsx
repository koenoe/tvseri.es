import type { ReactNode } from 'react';

import { CENTERED_SCROLL_MASK, SCROLL_BASE, SCROLL_MASK } from './layout';

/**
 * Masked scroll stage for Welcome steps and their skeletons. Keeps
 * `mask-image` on a non-scrolling outer wrapper and `overflow-y-auto` on its
 * child: placing both on the same DOM node inside a transformed `PageSlide`
 * causes Chromium's compositor to back the inner `<main>` with an opaque
 * `#1c2223` slab during client step transitions.
 */
export default function WelcomeScroll({
  centered = false,
  children,
}: Readonly<{
  centered?: boolean;
  children: ReactNode;
}>) {
  return (
    <div className={centered ? CENTERED_SCROLL_MASK : SCROLL_MASK}>
      <div className={SCROLL_BASE}>{children}</div>
    </div>
  );
}
