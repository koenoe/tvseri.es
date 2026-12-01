'use client';

import type { SpotlightLine, SpotlightLines } from '@tvseri.es/schemas';
import { useCallback, useSyncExternalStore } from 'react';
import * as v from 'valibot';

import { readAs } from '@/lib/api/readAs';
import { useIsSignedIn } from '@/lib/marking/hooks';

/** The sentence for a signed-in spotlight line */
export function spotlightLineText(line: SpotlightLine): string {
  switch (line.kind) {
    case 'favorite':
      return `Like ${line.title}, which you favourited`;
    case 'finished':
      return `Like ${line.title}, which you finished`;
    case 'up-to-date':
      return `Like ${line.title}, which you are up to date with`;
    case 'top-rated':
      return `Top rated in ${line.genre} that you haven’t seen`;
  }
}

/**
 * `/api/me/spotlight-lines`. A line of a kind this page doesn't know yet
 * (the API ships first) is none: that show keeps its hook line.
 */
export const SpotlightLinesSchema: v.GenericSchema<unknown, SpotlightLines> =
  v.object({
    lines: v.record(
      v.string(),
      v.fallback(
        v.nullable(
          v.variant('kind', [
            v.object({
              kind: v.picklist(['favorite', 'finished', 'up-to-date']),
              title: v.string(),
            }),
            v.object({ genre: v.string(), kind: v.literal('top-rated') }),
          ]),
        ),
        null,
      ),
    ),
  });

type Lines = SpotlightLines['lines'];

const EMPTY: Lines = {};

let lines: Lines = EMPTY;
let requested = false;
const listeners = new Set<() => void>();

function load() {
  if (requested) {
    return;
  }
  requested = true;
  void readAs(
    fetch('/api/me/spotlight-lines', { credentials: 'same-origin' }),
    SpotlightLinesSchema,
  ).then((body) => {
    lines = body?.lines ?? EMPTY;
    for (const listener of listeners) {
      listener();
    }
  });
}

/**
 * Signed in, the personal line per spotlight show (one call per tab, for the
 * API's own trending list); empty signed out and until it arrives, so the
 * hook line shows first and the personal one replaces it.
 */
export function useSpotlightLines(): Lines {
  const signedIn = useIsSignedIn();
  // Subscribing starts the one fetch (signed in only)
  const subscribe = useCallback(
    (listener: () => void) => {
      listeners.add(listener);
      if (signedIn) {
        load();
      }
      return () => {
        listeners.delete(listener);
      };
    },
    [signedIn],
  );
  return useSyncExternalStore(
    subscribe,
    () => lines,
    () => EMPTY,
  );
}
