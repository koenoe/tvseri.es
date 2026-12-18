import { useLayoutEffect, useRef, useState } from 'react';

import type { AppBrand } from '@/lib/connections/services';
import { appInAddress } from './appInAddress';
import { scrollToY } from './scroll';

/**
 * An action (Plex's pause, Skip all, Disconnect) draws the page again, for
 * the address it has by then. `?app=` was put there without Next
 * (`address.ts`), so Next takes that drawing for another page and goes to its
 * top, in a layout effect after ours. The commit right after it puts the
 * scroll back, before anything is painted.
 */
export default function useKeepsScroll(
  /** New with every drawing of the server's */
  drawing: unknown,
  {
    opened,
    openId,
  }: Readonly<{
    /** The pass the server drew open */
    opened: AppBrand | null;
    openId: AppBrand | null;
  }>,
): void {
  const drawnFor = useRef(opened);
  const last = useRef(drawing);
  const [kept, setKept] = useState<Readonly<{ y: number }> | null>(null);
  useLayoutEffect(() => {
    if (last.current === drawing) {
      return;
    }
    const asked = appInAddress();
    const another = asked !== drawnFor.current;
    last.current = drawing;
    drawnFor.current = asked;
    // A link to a pass not open yet goes where its flight takes it
    if (another && asked === openId) {
      setKept({ y: window.scrollY });
    }
  }, [drawing, openId]);
  useLayoutEffect(() => {
    if (kept) {
      scrollToY(kept.y);
    }
  }, [kept]);
}
