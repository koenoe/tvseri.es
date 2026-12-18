'use client';

import {
  createContext,
  startTransition,
  use,
  useCallback,
  useEffect,
  useState,
} from 'react';
import { useStore } from 'zustand';
import { createStore, type StoreApi } from 'zustand/vanilla';

import type { AppBrand } from '@/lib/connections/services';
import type { Arrival } from './arrival';

type WalletState = Readonly<{
  /** The pass open at the last landing; null once the stack was there */
  landed: AppBrand | null;
  /** A press is likely (a finger down, a pointer over it): its page is laid out, hidden (`pass.css`) */
  near: AppBrand | null;
  /** The pass that is open, or on its way there */
  openId: AppBrand | null;
  /** Passes whose page has been drawn: it stays, so what was settled in it stays settled */
  seen: ReadonlySet<AppBrand>;
}>;

export type WalletStore = StoreApi<WalletState>;

export const createWalletStore = (openId: AppBrand | null): WalletStore =>
  createStore<WalletState>(() => ({
    landed: openId,
    near: null,
    openId,
    seen: new Set(openId === null ? [] : [openId]),
  }));

/** A pass's page is drawn before it opens, hidden */
const draw = (store: WalletStore, id: AppBrand) =>
  store.setState(({ seen }) =>
    seen.has(id) ? { near: id } : { near: id, seen: new Set(seen).add(id) },
  );

export const setOpen = (store: WalletStore, openId: AppBrand | null) => {
  if (store.getState().openId === openId) {
    return;
  }
  if (openId !== null) {
    draw(store, openId);
  }
  store.setState({ openId });
};

/** Nothing moves any more, with this one open */
export const setLanded = (store: WalletStore, landed: AppBrand | null) =>
  store.setState({ landed });

/**
 * A pass's state for what it draws, told as a transition: a press only moves
 * the pass, and React draws in the time the movement leaves
 */
function useTold(store: WalletStore, id: AppBrand): boolean {
  const [told, setTold] = useState(() => store.getState().openId === id);
  useEffect(() => {
    const tell = (openId: AppBrand | null) =>
      startTransition(() => setTold(openId === id));
    tell(store.getState().openId);
    return store.subscribe((now, before) => {
      // The same said again would still draw the pass once
      if (now.openId !== before.openId) {
        tell(now.openId);
      }
    });
  }, [id, store]);
  return told;
}

const isInView = ({ landed, openId }: WalletState, id: AppBrand) =>
  openId === id || landed === id;

export type Wallet = Readonly<{
  arrival: Arrival | null;
  /** A pass was drawn (`usePassDrawn`); only where they open */
  drawn?: () => void;
  ids: ReadonlyArray<AppBrand>;
  /** The pass open on the first paint (`?app=`) */
  opened: AppBrand | null;
  /** Opens a pass, or puts the open one back; null where passes don't open (the welcome) */
  press: ((id: AppBrand) => void) | null;
  store: WalletStore;
}>;

export const WalletContext = createContext<Wallet | null>(null);

/** A pass's place in the stack, and whether it is open */
export type WalletSlot = Readonly<{
  /** The issue that brought it in: it rises into its place once (`PassPlace`) */
  arrival: Arrival | null;
  /** Its place: each head is 72 below the one before */
  at: number;
  /** On top of the stack, so it shows its whole face */
  last: boolean;
  /** Its page is laid out ahead of a press */
  near: boolean;
  /** A moment after the press (`useTold`); `useIsOpen` says it at once */
  open: boolean;
  /** Open on the first paint */
  opened: boolean;
  /** Draws its page ahead of a press */
  prepare: () => void;
  press: (() => void) | null;
  /** Its page is drawn */
  seen: boolean;
}>;

const NONE = createWalletStore(null);

/** Whether a pass is open, from the press on: only for what can say so cheaply */
export const useIsOpen = (id: AppBrand): boolean =>
  useStore(use(WalletContext)?.store ?? NONE, ({ openId }) => openId === id);

/**
 * Once this pass is back in the stack, at rest. Not a state: a landing would
 * draw the whole pass again for it
 */
export function useOutOfView(id: AppBrand, then: () => void): void {
  const store = use(WalletContext)?.store ?? NONE;
  useEffect(
    () =>
      store.subscribe((now, before) => {
        if (isInView(before, id) && !isInView(now, id)) {
          startTransition(then);
        }
      }),
    [id, store, then],
  );
}

/** Tells the wallet a pass is there: each streams in on its own, maybe under an open one */
export function usePassDrawn(ghost: boolean): void {
  const drawn = use(WalletContext)?.drawn;
  useEffect(() => {
    if (!ghost) {
      drawn?.();
    }
  }, [drawn, ghost]);
}

/** Null outside a wallet (a service not linked) */
export function useWalletSlot(id: AppBrand): WalletSlot | null {
  const wallet = use(WalletContext);
  const store = wallet?.store ?? NONE;
  const open = useTold(store, id);
  const near = useStore(store, (state) => state.near === id);
  const seen = useStore(store, (state) => state.seen.has(id));
  const prepare = useCallback(() => draw(store, id), [id, store]);
  const at = wallet?.ids.indexOf(id) ?? -1;
  if (!wallet || at === -1) {
    return null;
  }
  const { arrival, ids, opened, press } = wallet;
  return {
    arrival: arrival?.id === id ? arrival : null,
    at,
    last: at === ids.length - 1,
    near,
    open,
    opened: opened === id,
    prepare,
    press: press && (() => press(id)),
    seen,
  };
}
