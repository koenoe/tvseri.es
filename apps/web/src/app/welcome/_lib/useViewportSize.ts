'use client';

import { useSyncExternalStore } from 'react';

export type ViewportSize = Readonly<{
  height: number;
  width: number;
}>;

const SSR_VIEWPORT: ViewportSize = { height: 900, width: 1280 };

let cached: ViewportSize = SSR_VIEWPORT;

function readViewport(): ViewportSize {
  if (typeof window === 'undefined') {
    return SSR_VIEWPORT;
  }
  const height = window.innerHeight;
  const width = window.innerWidth;
  if (cached.height === height && cached.width === width) {
    return cached;
  }
  cached = { height, width };
  return cached;
}

function subscribe(onChange: () => void): () => void {
  if (typeof window === 'undefined') {
    return () => undefined;
  }
  window.addEventListener('resize', onChange, { passive: true });
  return () => window.removeEventListener('resize', onChange);
}

const getServerSnapshot = (): ViewportSize => SSR_VIEWPORT;

/** Reactive viewport dimensions (`useSyncExternalStore`, SSR-safe). */
export function useViewportSize(): ViewportSize {
  return useSyncExternalStore(subscribe, readViewport, getServerSnapshot);
}

/** Clamps `value` between `min` and `max`. */
export const clampInt = (value: number, min: number, max: number): number =>
  Math.max(min, Math.min(max, value));
