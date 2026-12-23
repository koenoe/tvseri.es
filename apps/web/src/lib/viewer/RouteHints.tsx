'use client';

import { usePathname } from 'next/navigation';
import { useLayoutEffect, useRef } from 'react';

import { WELCOME_COOKIE_NAME } from '@/auth/cookies';
import { readCookieUser, readDisplayUsername } from '@/auth/displayUsername';

import { browserStorage } from '@/lib/browserStorage';
import { browserDevice } from '@/lib/extension/browserSupport';
import { readRuntime } from '@/lib/extension/runtime';
import { lastCardYear } from '@/lib/stats/statsYear';

import { adoptSheet } from './adoptSheet';
import {
  applyHtmlHints,
  HINT_KEYS,
  LANES_SHEET,
  VIEWER_HINT_KEYS,
} from './htmlHints';
import { profileRole } from './profileRole';
import { applyWelcomeStep, navigatorFacts } from './welcomeStep';

/**
 * The same hints as the root pre-paint script, and the welcome's step, for
 * client navigations (the scripts run once per document): set in a layout effect, so before the new
 * route's first paint. Not on mount: the script already drew the document's own
 * path, and a second reading after it could take back what was painted (the
 * welcome cookie run out by then, a library hint written meanwhile).
 */
export default function RouteHints() {
  const pathname = usePathname();
  const drawn = useRef(pathname);
  useLayoutEffect(() => {
    if (drawn.current === pathname) {
      return;
    }
    drawn.current = pathname;
    let lanes = '';
    applyHtmlHints({
      app: /[?&]app=(\w+)/.exec(window.location.search)?.[1],
      cardYear: lastCardYear(new Date()),
      extensionMissing: readRuntime() === null,
      keys: HINT_KEYS,
      lanes: (rules) => {
        lanes = rules;
      },
      newAccount: readCookieUser(document.cookie, WELCOME_COOKIE_NAME) !== null,
      path: pathname,
      role: profileRole,
      root: document.documentElement,
      storage: browserStorage(),
      user: readDisplayUsername(document.cookie),
      viewerKeys: VIEWER_HINT_KEYS,
      year: new Date().getUTCFullYear(),
    });
    // empty off an overview, or one not seen here before
    adoptSheet(LANES_SHEET, lanes);
    // the welcome's document has its own script (`welcomeStepScript`)
    if (pathname === '/welcome') {
      applyWelcomeStep(
        document.documentElement,
        window.location.search,
        browserDevice(navigatorFacts(navigator)),
      );
    }
  }, [pathname]);
  return null;
}
