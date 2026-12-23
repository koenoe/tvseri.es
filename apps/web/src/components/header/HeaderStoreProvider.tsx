'use client';

import { createContext, type ReactNode, use, useState } from 'react';
import { useStore } from 'zustand';

import { createHeaderStore, type HeaderStore } from './store';

type HeaderStoreApi = ReturnType<typeof createHeaderStore>;

const HeaderStoreContext = createContext<HeaderStoreApi | null>(null);

/**
 * One store per header: its mode (static, pill, hidden) and the menu. Shared
 * by the frame, the logo, the search button and the menu.
 */
export function HeaderStoreProvider({
  children,
}: Readonly<{
  children: ReactNode;
}>) {
  const [store] = useState(() => createHeaderStore());

  return <HeaderStoreContext value={store}>{children}</HeaderStoreContext>;
}

export function useHeaderStore<T>(selector: (store: HeaderStore) => T): T {
  const store = use(HeaderStoreContext);

  if (!store) {
    throw new Error(
      'useHeaderStore must be used within <HeaderStoreProvider />',
    );
  }

  return useStore(store, selector);
}
