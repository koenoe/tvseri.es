'use client';

import { useSyncExternalStore } from 'react';
import * as v from 'valibot';

import { readDisplayUsername } from '@/auth/displayUsername';
import {
  REGION_HINT_KEY,
  REGION_HINT_MAX_AGE_MS,
  REGION_HINT_VERSION,
  readRegionHint,
} from './regionHint';
import { regionUrl } from './regionUrl';

const RegionSchema = v.object({ region: v.pipe(v.string(), v.length(2)) });

/** Answers per viewer, shared by every caller in the tab */
const regions = new Map<string | null, string>();
/** Viewers whose stored hint was already read (fresh or not) */
const checked = new Set<string | null>();
/** Viewers whose last ask got no region (offline, a bot challenge's page) */
const failed = new Set<string | null>();
const inFlight = new Set<string | null>();
const listeners = new Set<() => void>();

function notify() {
  for (const listener of listeners) {
    listener();
  }
}

function storage(): Storage | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

const currentUser = () => readDisplayUsername(document.cookie);

/** This viewer's region: in memory, else the browser's fresh stored hint */
function known(user: string | null): string | null {
  const region = regions.get(user);
  if (region || checked.has(user)) {
    return region ?? null;
  }
  checked.add(user);
  const stored = readRegionHint(
    storage(),
    user,
    Date.now(),
    REGION_HINT_KEY,
    REGION_HINT_VERSION,
    REGION_HINT_MAX_AGE_MS,
  );
  if (stored) {
    regions.set(user, stored);
  }
  return stored;
}

function store(user: string | null, region: string) {
  regions.set(user, region);
  failed.delete(user);
  try {
    storage()?.setItem(
      REGION_HINT_KEY,
      JSON.stringify({
        r: region,
        t: Date.now(),
        u: user ?? '',
        v: REGION_HINT_VERSION,
      }),
    );
  } catch {
    // full or blocked storage: the next document asks again
  }
  notify();
}

/** The region `/api/region` answers, null for anything but a valid one */
async function ask(
  user: string | null,
  cache?: RequestCache,
): Promise<string | null> {
  try {
    const response = await fetch(regionUrl(user), {
      cache,
      credentials: 'same-origin',
    });
    if (!response.ok) {
      return null;
    }
    const parsed = v.safeParse(RegionSchema, await response.json());
    return parsed.success ? parsed.output.region : null;
  } catch {
    // offline, or a page that isn't JSON (Vercel's bot challenge)
    return null;
  }
}

async function load(user: string | null, cache?: RequestCache): Promise<void> {
  if (inFlight.has(user)) {
    return;
  }
  inFlight.add(user);
  const region = await ask(user, cache);
  inFlight.delete(user);
  if (region) {
    store(user, region);
  } else if (!regions.has(user)) {
    // No line rather than a wrong one, and no placeholder pulsing for good;
    // a region already drawn stays (a failed refresh from Settings)
    failed.add(user);
    notify();
  }
}

function subscribe(onChange: () => void) {
  listeners.add(onChange);
  const user = currentUser();
  if (!known(user)) {
    void load(user);
  }
  return () => {
    listeners.delete(onChange);
  };
}

function getSnapshot(): string | false | null {
  const user = currentUser();
  return known(user) ?? (failed.has(user) ? false : null);
}
const getServerSnapshot = () => null;

/**
 * The viewer's region code, `null` until it is known (always on the server
 * and during hydration, so the cached page is the same for everyone),
 * `false` when `/api/region` gave none (each new mount asks again). The
 * answer is kept on this browser for a day (`lib/region/regionHint`): the
 * pre-paint script draws it before React does, and `/api/region` is asked
 * at most once a day.
 */
export function useRegion(): string | false | null {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}

/**
 * Asks again past the stored copy (and the browser's), e.g. after the
 * viewer saved another country in Settings.
 */
export function refreshRegion(): Promise<void> {
  return load(currentUser(), 'reload');
}
