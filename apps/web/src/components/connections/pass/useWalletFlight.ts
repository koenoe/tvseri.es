'use client';

import { type RefObject, useLayoutEffect, useRef } from 'react';

import type { AppBrand } from '@/lib/connections/services';
import { WIDE_XL } from '@/lib/media/breakpoints';
import { matchesNow } from '@/lib/media/useMediaQuery';
import { appToggleId } from '../appToggleId';
import { forgetAddress } from './address';
import { createPassFlight, type PassFlight } from './passFlight';

const NAME = '[data-pass-name]';

/**
 * Moves the passes (`passFlight`) as the open one changes. A press has
 * started it already (`start`); what else opens one (Back, a link, a page not
 * drawn yet) starts it here, after the commit and before the paint. Focus
 * goes to the name of the pass opened, and back to its place in the list.
 */
export default function useWalletFlight(
  root: RefObject<HTMLElement | null>,
  flight: RefObject<PassFlight | null>,
  {
    first,
    ids,
    onLanded,
    open,
    openId,
    shownAlready,
    shut,
  }: Readonly<{
    /** The pass the server drew open */
    first: AppBrand | null;
    ids: ReadonlyArray<AppBrand>;
    /** Nothing moves any more, and the browser has time */
    onLanded: () => void;
    open: (id: AppBrand) => void;
    openId: AppBrand | null;
    /** The browser's own swipe showed this change (`useWalletAddress`) */
    shownAlready: () => boolean;
    shut: () => void;
  }>,
): void {
  useLayoutEffect(() => {
    const node = root.current;
    if (!node) {
      return;
    }
    const made = createPassFlight(node, {
      landed: onLanded,
      open,
      shut,
    });
    flight.current = made;
    const fit = () => made.fit();
    window.addEventListener('resize', fit);
    return () => {
      window.removeEventListener('resize', fit);
      made.stop();
      forgetAddress();
      flight.current = null;
    };
  }, [flight, onLanded, open, root, shut]);

  const was = useRef(first);
  useLayoutEffect(() => {
    const before = was.current;
    was.current = openId;
    if (before === openId || (openId !== null && !ids.includes(openId))) {
      return;
    }
    flight.current?.go(openId, { instant: shownAlready() });
    const focusOn = (target: Element | null | undefined) => {
      if (target instanceof HTMLElement) {
        target.focus({ preventScroll: true });
      }
    };
    // With the first frame: in the press it would lay the page out for itself
    const frame = requestAnimationFrame(() => {
      if (openId !== null && matchesNow(WIDE_XL)) {
        flight.current?.whenFree(openId, () =>
          focusOn(
            root.current?.querySelector(`[data-pass-page="${openId}"] ${NAME}`),
          ),
        );
      } else {
        focusOn(
          document.getElementById(appToggleId(openId ?? before ?? 'plex')),
        );
      }
    });
    return () => cancelAnimationFrame(frame);
  }, [flight, ids, openId, root, shownAlready]);
}
