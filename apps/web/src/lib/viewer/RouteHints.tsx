'use client';

import { usePathname } from 'next/navigation';
import { useLayoutEffect, useRef } from 'react';

import { WELCOME_COOKIE_NAME } from '@/auth/cookies';
import { readCookieUser, readDisplayUsername } from '@/auth/displayUsername';

import { applyHtmlHints, HINT_KEYS } from './htmlHints';

function storage(): Storage | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

/**
 * The same hints as the root pre-paint script, for client navigations (the
 * script runs once per document): set in a layout effect, so before the new
 * route's first paint. Not on mount: the script already drew the document's
 * own path, and a second reading after it could take back what was painted
 * (the welcome cookie the toast has taken by then, a library hint written
 * meanwhile). Renders nothing.
 */
export default function RouteHints() {
  const pathname = usePathname();
  const drawn = useRef(pathname);
  useLayoutEffect(() => {
    if (drawn.current === pathname) {
      return;
    }
    drawn.current = pathname;
    applyHtmlHints({
      keys: HINT_KEYS,
      newAccount: readCookieUser(document.cookie, WELCOME_COOKIE_NAME) !== null,
      path: pathname,
      root: document.documentElement,
      storage: storage(),
      user: readDisplayUsername(document.cookie),
      year: new Date().getUTCFullYear(),
    });
  }, [pathname]);
  return null;
}
