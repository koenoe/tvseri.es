'use client';

import {
  createContext,
  type ReactNode,
  use,
  useState,
  useSyncExternalStore,
} from 'react';

/**
 * The slot's element, held outside React state: the provider's value never
 * changes, so the slot mounting can't update a pass that is still to
 * hydrate (a dehydrated boundary given an update renders on the client,
 * throwing away its streamed HTML)
 */
type Target = Readonly<{
  get: () => HTMLElement | null;
  set: (node: HTMLElement | null) => void;
  subscribe: (listener: () => void) => () => void;
}>;

const targetStore = (): Target => {
  let node: HTMLElement | null = null;
  const listeners = new Set<() => void>();
  return {
    get: () => node,
    set: (next) => {
      if (next !== node) {
        node = next;
        for (const listener of listeners) {
          listener();
        }
      }
    },
    subscribe: (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
};

const RailPairingContext = createContext<Target | null>(null);

/**
 * Above both columns: the pass that pairs (in the wallet) and the rail's
 * slot it renders its card into
 */
export function RailPairingProvider({
  children,
}: Readonly<{ children: ReactNode }>) {
  const [target] = useState(targetStore);
  return <RailPairingContext value={target}>{children}</RailPairingContext>;
}

/**
 * Above the extension's card, where a pairing pass portals its card
 * (`createPortal(<ExtensionPairing … />, target)`); while it holds one, the
 * extension's own card steps aside (CSS, `RailExtension`)
 */
export function RailPairingSlot() {
  const target = use(RailPairingContext);
  // Out of the rail's flow (and its gap) while empty
  return (
    <div className="empty:hidden" data-rail-pairing="" ref={target?.set} />
  );
}

const NO_TARGET: Target['subscribe'] = () => () => {};
const none = () => null;

/** The slot's element to portal into; null until it mounts, or without a provider */
export function useRailPairingTarget(): HTMLElement | null {
  const target = use(RailPairingContext);
  return useSyncExternalStore(
    target?.subscribe ?? NO_TARGET,
    target?.get ?? none,
    none,
  );
}
