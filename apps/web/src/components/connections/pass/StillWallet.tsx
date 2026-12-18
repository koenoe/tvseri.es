'use client';

import { type ReactNode, useMemo, useState } from 'react';

import type { AppBrand } from '@/lib/connections/services';
import { useLanded } from './arrival';
import { heads } from './stackHeads';
import { createWalletStore, WalletContext } from './WalletContext';

/** The passes where they only stack (the welcome): nothing opens, so none of what moves them loads */
export default function StillWallet({
  children,
  ids,
}: Readonly<{ children: ReactNode; ids: ReadonlyArray<AppBrand> }>) {
  const [store] = useState(() => createWalletStore(null));
  const landed = useLanded(ids);
  const style = useMemo(() => heads(ids), [ids]);
  const value = useMemo(
    () => ({ arrival: landed, ids, opened: null, press: null, store }),
    [ids, landed, store],
  );
  return (
    <WalletContext value={value}>
      <div data-wallet="stack" style={style}>
        {children}
      </div>
    </WalletContext>
  );
}
