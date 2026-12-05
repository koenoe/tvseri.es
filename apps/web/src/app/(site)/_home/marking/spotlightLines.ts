'use client';

import type { SpotlightLine, SpotlightLines } from '@tvseri.es/schemas';
import { useCallback, useSyncExternalStore } from 'react';
import * as v from 'valibot';

import { readAs } from '@/lib/api/readAs';
import { useIsSignedIn } from '@/lib/marking/hooks';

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
let loaded = false;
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
    loaded = true;
    for (const listener of listeners) {
      listener();
    }
  });
}

export type SpotlightLinesState = Readonly<{
  lines: Lines;
  /**
   * Not known yet whether a personal line replaces the hook: signed in (or
   * not known to be signed out, as in the server's render) before the call
   * answers. A failed call answers with none: the hook lines stay.
   */
  pending: boolean;
}>;

const PENDING: SpotlightLinesState = { lines: EMPTY, pending: true };
const SETTLED: SpotlightLinesState = { lines: EMPTY, pending: false };
let state: SpotlightLinesState = PENDING;
const snapshot = () => {
  if (loaded && (state.pending || state.lines !== lines)) {
    state = { lines, pending: false };
  }
  return state;
};

/**
 * Signed in, the personal line per spotlight show (one call per tab, for the
 * API's own trending list), `pending` until it answers so the slide holds a
 * ghost rather than swapping its hook in view; signed out, the hook lines.
 */
export function useSpotlightLines(): SpotlightLinesState {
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
  const known = useSyncExternalStore(subscribe, snapshot, () => PENDING);
  return signedIn === false ? SETTLED : known;
}
