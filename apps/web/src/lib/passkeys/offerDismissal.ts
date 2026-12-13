import { browserStorage } from '@/lib/browserStorage';

/**
 * The passkey offer's Not now, kept on this browser per account: a
 * member's no doesn't hide it from someone else signing in here, and the
 * offer itself ends a day after sign-up anyway
 */

const keyOf = (userId: string) => `tvseries:passkey-offer-dismissed:${userId}`;

const listeners = new Set<() => void>();

export function isOfferDismissed(userId: string): boolean {
  try {
    return browserStorage()?.getItem(keyOf(userId)) === '1';
  } catch {
    return false;
  }
}

/** Kept where the browser lets it be; hidden for this page either way */
export function dismissOffer(userId: string): void {
  try {
    browserStorage()?.setItem(keyOf(userId), '1');
  } catch {
    // full or blocked storage: the offer comes back on the next visit
  }
  for (const listener of listeners) {
    listener();
  }
}

/** For `useSyncExternalStore`: this tab's Not now and other tabs' */
export function subscribeOfferDismissal(listener: () => void): () => void {
  listeners.add(listener);
  window.addEventListener('storage', listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener('storage', listener);
  };
}
