'use client';

import {
  type ReactNode,
  useCallback,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { useStore } from 'zustand';

import type { AppBrand } from '@/lib/connections/services';
import whenIdle from '@/lib/lazy/whenIdle';
import { settleAddress, showPass, showStack } from './address';
import { useLanded } from './arrival';
import type { PassFlight } from './passFlight';
import { heads } from './stackHeads';
import useEscapeShuts from './useEscapeShuts';
import useKeepsScroll from './useKeepsScroll';
import useWalletAddress from './useWalletAddress';
import useWalletFlight from './useWalletFlight';
import {
  createWalletStore,
  setLanded,
  setOpen,
  WalletContext,
} from './WalletContext';

/**
 * The passes (`DESIGN.md`, Connected apps), in Streaming services' order
 * (`walletIds`): each head 72 below the one before, the last one whole. Press a
 * pass and that pass opens; go back and it returns to its own place.
 * Nothing is ever reordered. `passFlight` moves them; the address says which
 * is open (`?app=`), so Back, Forward, a reload and a link all work, and
 * opening asks the server for nothing.
 */
export default function Wallet({
  children,
  ids,
  opened = null,
}: Readonly<{
  /** Each pass, in `ids`' order (`PassPlace` finds its place by its id) */
  children: ReactNode;
  ids: ReadonlyArray<AppBrand>;
  /** The pass a link opens on arrival (`?app=`) */
  opened?: AppBrand | null;
}>) {
  const [store] = useState(() => createWalletStore(opened));
  // What the server drew: the flight takes `data-wallet` over from here
  const [first] = useState(opened);
  const openId = useStore(store, (state) => state.openId);
  const root = useRef<HTMLDivElement>(null);
  const flight = useRef<PassFlight | null>(null);
  // The movement first, with the page as it lies; then what React draws of it
  const open = useCallback(
    (id: AppBrand) => {
      flight.current?.start(id);
      showPass(id);
      setOpen(store, id);
    },
    [store],
  );
  const shut = useCallback(() => {
    flight.current?.start(null);
    showStack();
    setOpen(store, null);
  }, [store]);
  const press = useCallback(
    (id: AppBrand) => (store.getState().openId === id ? shut() : open(id)),
    [open, shut, store],
  );

  const shownAlready = useWalletAddress(store, ids);
  // Before the flight, whose own scroll comes after it
  useKeepsScroll(children, { opened: first, openId });

  // A pass just issued opens once it's there, if its issue says so
  const onOpen = useCallback((id: string) => open(id as AppBrand), [open]);
  const landed = useLanded(ids, onOpen);

  // The open pass left (a Disconnect)
  const gone = openId !== null && !ids.includes(openId);
  useLayoutEffect(() => {
    if (gone) {
      window.history.replaceState(null, '', window.location.pathname);
      setOpen(store, null);
    }
  }, [gone, store]);

  const onLanded = useCallback(() => {
    const { openId: landed } = store.getState();
    settleAddress();
    // Once that Back has been: React would draw this in one go with it
    whenIdle(() => setLanded(store, landed), { fallbackDelay: 60 });
  }, [store]);
  useWalletFlight(root, flight, {
    first,
    ids,
    onLanded,
    open,
    openId,
    shownAlready,
    shut,
  });
  useEscapeShuts(openId !== null, shut);

  const onDrawn = useCallback(() => flight.current?.cover(), []);
  const style = useMemo(() => heads(ids), [ids]);
  const value = useMemo(
    () => ({
      arrival: landed,
      drawn: onDrawn,
      ids,
      opened: first,
      press,
      store,
    }),
    [first, ids, landed, onDrawn, press, store],
  );
  const drawn = first === null ? 'stack' : 'open';
  return (
    <WalletContext value={value}>
      <div data-wallet={drawn} ref={root} style={style}>
        {children}
      </div>
    </WalletContext>
  );
}
