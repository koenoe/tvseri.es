'use client';

import { type CSSProperties, createContext, use } from 'react';

import type { Arrival } from './arrival';
import type { PassDepth } from './Pass';

/** A pass's place in the wallet: how deep, and whether its page is open */
export type WalletSlot = Readonly<{
  /**
   * The issue that brought this pass in, while this wallet is the one it
   * landed in: it rises into its place once per issue (`PassPlace`)
   */
  arrival: Arrival | null;
  depth: PassDepth;
  /** Where its page goes, under the wallet; null until the page is drawn */
  pageNode: HTMLElement | null;
  /** The page's id, for the head's `aria-controls` */
  pageId: string;
  open: boolean;
  /** Its box in the stack */
  place: Readonly<{ className: string; style: CSSProperties | undefined }>;
  /**
   * A head behind comes to the front; the front one opens or closes. Null
   * in a still wallet (the welcome): nothing to press, no page
   */
  press: (() => void) | null;
}>;

export type Wallet = Readonly<{
  slotOf: (id: string) => WalletSlot | null;
}>;

export const WalletContext = createContext<Wallet | null>(null);

/** Null outside a wallet (the welcome; a service not linked) */
export const useWalletSlot = (id: string): WalletSlot | null =>
  use(WalletContext)?.slotOf(id) ?? null;
