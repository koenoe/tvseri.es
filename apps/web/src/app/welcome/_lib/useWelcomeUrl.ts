'use client';

import type { SetupPart } from '@tvseri.es/schemas';
import { useCallback } from 'react';

import useOwnSearchParams from '@/lib/navigation/useOwnSearchParams';
import { nextPathOf, stepOf, type WelcomeStep } from '@/lib/welcome/flow';

/**
 * The step lives in the URL (`?step=`), written with the native History
 * API (Next syncs `useSearchParams` with it: no server round trip), one
 * entry a step, so Back and Forward walk the steps and a refresh keeps
 * the step. `?next=` is where Done and Set up later land.
 */
export default function useWelcomeUrl(steps: ReadonlyArray<SetupPart>) {
  const params = useOwnSearchParams((pathname) => pathname === '/welcome');
  const step = stepOf(params.get('step'), steps);
  const next = nextPathOf(params.get('next'));

  const go = useCallback((to: WelcomeStep) => {
    const url = new URL(window.location.href);
    if (to === 'intro') {
      url.searchParams.delete('step');
    } else {
      url.searchParams.set('step', to);
    }
    window.history.pushState(null, '', `${url.pathname}${url.search}`);
    window.scrollTo({ top: 0 });
  }, []);

  return { go, next, step };
}
