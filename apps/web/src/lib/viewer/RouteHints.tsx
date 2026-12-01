'use client';

import { usePathname } from 'next/navigation';
import { useLayoutEffect, useRef } from 'react';

import { WELCOME_COOKIE_NAME } from '@/auth/cookies';
import { readCookieUser, readDisplayUsername } from '@/auth/displayUsername';

import {
  applyHtmlHints,
  CIRCLE_HINT_KEY,
  CIRCLE_HINT_VERSION,
  LIBRARY_HINT_KEY,
  LIBRARY_HINT_VERSION,
  PLEX_HINT_KEY,
  PLEX_HINT_VERSION,
  PROMPT_HINT_KEY,
  PROMPT_HINT_VERSION,
  WEEK_HINT_KEY,
  WEEK_HINT_VERSION,
} from './htmlHints';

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
    applyHtmlHints(
      document.documentElement,
      pathname,
      readDisplayUsername(document.cookie),
      storage(),
      new Date().getUTCFullYear(),
      LIBRARY_HINT_KEY,
      LIBRARY_HINT_VERSION,
      PLEX_HINT_KEY,
      PLEX_HINT_VERSION,
      PROMPT_HINT_KEY,
      PROMPT_HINT_VERSION,
      WEEK_HINT_KEY,
      WEEK_HINT_VERSION,
      readCookieUser(document.cookie, WELCOME_COOKIE_NAME) !== null,
      CIRCLE_HINT_KEY,
      CIRCLE_HINT_VERSION,
    );
  }, [pathname]);
  return null;
}
