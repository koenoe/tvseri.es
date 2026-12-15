'use client';

import { useSyncExternalStore } from 'react';

/** What the server lays out for: the CSS slot classes correct it on frame 0 */
const SERVER_VIEWPORT = { height: 900, width: 1280 } as const;

function subscribe(onChange: () => void): () => void {
  window.addEventListener('resize', onChange, { passive: true });
  return () => window.removeEventListener('resize', onChange);
}

/**
 * A count the viewport decides (`viewportFit`), read in render. A resize only
 * recomputes the number; the component renders again when the number changes
 * (a band crossed), never on every resize frame.
 */
export function useViewportFit(
  countFor: (width: number, height: number) => number,
): number {
  const read = () => countFor(window.innerWidth, window.innerHeight);
  const server = () => countFor(SERVER_VIEWPORT.width, SERVER_VIEWPORT.height);
  return useSyncExternalStore(subscribe, read, server);
}
