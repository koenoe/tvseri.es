import {
  CONNECTED_APPS,
  connectedAppHref,
} from '@/lib/connections/connectedAppHref';
import type { AppBrand } from '@/lib/connections/services';
import { WIDE_XL } from '@/lib/media/breakpoints';
import { matchesNow } from '@/lib/media/useMediaQuery';
import { appInAddress } from './appInAddress';

/**
 * An opened pass's address: `?app=` on the same page, kept in the browser's
 * history by hand, so opening asks the server for nothing. Our own mark on
 * an entry says it was pushed over the stack, so closing it is a Back.
 *
 * Next draws its whole tree again for an address it hears of, and a Back
 * does it in one go: in the middle of a flight that drops frames. So an
 * entry of ours goes in with Next's own state, which it lets through
 * unheard, and it is told once the pass has landed (`settleAddress`);
 * closing leaves the entry then too. Next never hears that Back itself
 * (`leaving`), as React draws a popstate in one go: it hears the address
 * once we're there, which React draws in slices.
 */
const PUSHED = 'tvseriesPass';

type Address =
  /** It names what is open, or on its way; `heard`: Next knows it */
  | Readonly<{ at: 'shown'; heard: boolean }>
  /** The stack's is asked for; its Back waits for the landing */
  | Readonly<{ at: 'closing'; heard: boolean }>
  /** A Back of ours on its way; a pass pressed meanwhile waits for it */
  | Readonly<{ at: 'leaving'; next: AppBrand | null }>;

const SETTLED: Address = { at: 'shown', heard: true };

let address: Address = SETTLED;

/** The pass the address asks for */
export const askedNow = (): AppBrand | null =>
  address.at === 'closing' ? null : appInAddress();

const stateHere = (): Record<string, unknown> => {
  const state: unknown = window.history.state;
  return typeof state === 'object' && state !== null ? { ...state } : {};
};

const pushedHere = () => PUSHED in stateHere();

/** Still on the passes' page: another's address is never ours to write */
const isHere = () => window.location.pathname === CONNECTED_APPS;

/** The stack's own address, which Next hears */
const writeStack = () => window.history.replaceState(null, '', CONNECTED_APPS);

/** Opening from the stack adds an entry; from another pass it takes its place */
export function showPass(id: AppBrand): void {
  if (address.at === 'leaving') {
    address = { at: 'leaving', next: id };
    return;
  }
  const asked = appInAddress();
  if (asked === id) {
    address = { at: 'shown', heard: address.heard };
    return;
  }
  address = { at: 'shown', heard: false };
  const href = connectedAppHref(id);
  if (asked === null) {
    // Beside the list the page scrolls on while a pass is open: a Back to
    // this entry leaves it where it is, until it is there (`arrived`)
    if (matchesNow(WIDE_XL)) {
      window.history.scrollRestoration = 'manual';
    }
    window.history.pushState({ ...stateHere(), [PUSHED]: true }, '', href);
    window.history.scrollRestoration = 'auto';
  } else {
    window.history.replaceState(stateHere(), '', href);
  }
}

/** The stack's address again, once it has landed */
export function showStack(): void {
  if (address.at === 'leaving') {
    address = { at: 'leaving', next: null };
    return;
  }
  const at = appInAddress() === null ? 'shown' : 'closing';
  address = { at, heard: address.heard };
}

/** Nothing moves any more: the address is what is open, and Next hears it */
export function settleAddress(): void {
  if (address.at === 'leaving') {
    return;
  }
  const { at, heard } = address;
  address = SETTLED;
  if (!isHere()) {
    return;
  }
  if (at === 'closing') {
    if (pushedHere()) {
      address = { at: 'leaving', next: null };
      window.history.back();
    } else {
      writeStack();
    }
    return;
  }
  const asked = appInAddress();
  if (!heard && asked !== null) {
    const mark = pushedHere() ? { [PUSHED]: true } : null;
    window.history.replaceState(mark, '', connectedAppHref(asked));
  }
}

/** A `popstate` now is our own Back, over the same page */
export const leaving = (): boolean => address.at === 'leaving';

/** On `popstate`: the pass the address asks for now, one that waited included */
export function arrived(): AppBrand | null {
  const waited = address.at === 'leaving' ? address.next : null;
  forgetAddress();
  window.history.scrollRestoration = 'auto';
  if (waited !== null && isHere()) {
    showPass(waited);
  }
  return appInAddress();
}

/**
 * Next hears of the stack's address after a Back of ours. Not within the
 * `popstate`: there React still draws in one go
 */
export function tellStack(): void {
  if (!leaving() && isHere() && appInAddress() === null) {
    writeStack();
  }
}

/** The page is left: nothing of a flight cut short is owed */
export function forgetAddress(): void {
  address = SETTLED;
}
