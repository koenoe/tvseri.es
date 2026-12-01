import { useState, useSyncExternalStore } from 'react';

const subscribe = () => () => undefined;

/**
 * Whether a soft navigation has moved the URL off the page the document
 * loaded (its Navigation Timing entry; none in jsdom: not moved)
 */
function movedSinceLoad(): boolean {
  const [load] = performance.getEntriesByType?.('navigation') ?? [];
  return (
    load !== undefined && new URL(load.name).pathname !== location.pathname
  );
}

/**
 * A key for the links of an island whose marks follow the route only in
 * their attributes (the profile tabs, Library's shelves). A click elsewhere
 * hydrates its own island first and can start a navigation before this one
 * hydrates; this one then hydrates on the new route over the server's HTML
 * for the old one, and React keeps the server's attributes (the old link
 * stays marked). Only then does the key change once hydrated, so the links
 * mount again from the route they are on. On the page the server drew the
 * links stay: a press is what hydrates them, and a new link under the
 * pointer gets no click (CI: the tab pressed never navigated).
 */
export default function useHydratedKey(): 'client' | 'server' {
  const hydrated = useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
  // read as it hydrates (or mounts: then the key never changes)
  const [moved] = useState(
    () => typeof window !== 'undefined' && movedSinceLoad(),
  );
  return hydrated && moved ? 'client' : 'server';
}
