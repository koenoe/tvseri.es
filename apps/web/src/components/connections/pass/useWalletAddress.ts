'use client';

import { useCallback, useEffect, useLayoutEffect, useRef } from 'react';

import { CONNECTED_APPS } from '@/lib/connections/connectedAppHref';
import type { AppBrand } from '@/lib/connections/services';
import keepOwnBacks from '@/lib/navigation/keepOwnBacks';
import useOwnSearchParams from '@/lib/navigation/useOwnSearchParams';
import { arrived, askedNow, leaving, tellStack } from './address';
import { setOpen, type WalletStore } from './WalletContext';

/** The only page with passes that open */
const isHere = (pathname: string) => pathname === CONNECTED_APPS;

/**
 * The address is the truth of which pass is open (`?app=`): Back and
 * Forward say it, and so does a page drawn again from Next's cache or a
 * link to this same page. Returns whether the browser's own swipe showed
 * the last change already; asked once, it's forgotten.
 */
export default function useWalletAddress(
  store: WalletStore,
  ids: ReadonlyArray<AppBrand>,
): () => boolean {
  const params = useOwnSearchParams(isHere);
  const swiped = useRef(false);
  useEffect(() => {
    const onPop = (event: PopStateEvent) => {
      swiped.current = event.hasUAVisualTransition;
      setOpen(store, arrived());
    };
    const unkeep = keepOwnBacks((event) => {
      const ours = leaving();
      if (ours) {
        onPop(event);
        setTimeout(tellStack);
      }
      return ours;
    });
    window.addEventListener('popstate', onPop);
    return () => {
      unkeep();
      window.removeEventListener('popstate', onPop);
    };
  }, [store]);
  // biome-ignore lint/correctness/useExhaustiveDependencies: the query changing is what asks; the address and the passes are read live
  useLayoutEffect(() => {
    const asked = askedNow();
    // One that isn't connected opens nothing
    const known = asked !== null && ids.includes(asked) ? asked : null;
    if (known !== store.getState().openId) {
      setOpen(store, known);
    }
  }, [params, store]);
  return useCallback(() => {
    const shown = swiped.current;
    swiped.current = false;
    return shown;
  }, []);
}
