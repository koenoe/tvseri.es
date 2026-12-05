'use client';

import { useSyncExternalStore } from 'react';

import { createLoader } from '@/lib/lazy/createLoader';

type Sonner = typeof import('sonner');

/**
 * sonner in its own chunk: no page needs it before its first toast, so it
 * stays out of every route's first-load JS. The Toaster starts the load
 * when it mounts (after hydration); a toast fired before it lands waits
 * for it, and sonner hands toasts made before its Toaster subscribed to it.
 */
const sonner = createLoader<Sonner>(() => import('sonner'));
const listeners = new Set<() => void>();

const load = () =>
  sonner.load().then((mod) => {
    for (const listener of listeners) {
      listener();
    }
    return mod;
  });

/**
 * Runs `use` with sonner: now when it is in, so a toast never waits a tick
 * once the chunk has loaded, else when it lands. A failed chunk drops the
 * call (`onFail` undoes what the caller already set); the next call tries
 * again.
 */
export function withSonner(
  use: (mod: Sonner) => void,
  onFail?: () => void,
): void {
  const loaded = sonner.get();
  if (loaded) {
    use(loaded);
    return;
  }
  load().then(use, () => onFail?.());
}

export const dismissToast = (id?: number | string) =>
  withSonner(({ toast }) => {
    toast.dismiss(id);
  });

const subscribe = (onChange: () => void) => {
  listeners.add(onChange);
  load().catch(() => undefined);
  return () => {
    listeners.delete(onChange);
  };
};
const getSnapshot = () => sonner.get()?.Toaster ?? null;
const getServerSnapshot = () => null;

/** sonner's `Toaster`, loading it on mount: null until it is in */
export const useSonnerToaster = () =>
  useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
