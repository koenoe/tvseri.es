'use client';

import { useCallback, useState, useSyncExternalStore } from 'react';

import FlashRing from '@/components/motion/FlashRing';

const NOTHING = () => () => {};

/**
 * One ring round its `relative` parent when the page was opened at its
 * anchor (`#last-import`, History's CSV tag), so you see where you landed;
 * once, never again on that visit. None with reduced motion (CSS hides it)
 * and none on the server, so both first paints agree.
 */
export default function ArrivalFlash({ id }: Readonly<{ id: string }>) {
  const arrived = useSyncExternalStore(
    NOTHING,
    () => window.location.hash === `#${id}`,
    () => false,
  );
  const [done, setDone] = useState(false);
  const end = useCallback(() => setDone(true), []);
  return arrived && !done ? (
    <FlashRing className="motion-reduce:hidden" delay={0.2} onDone={end} />
  ) : null;
}
