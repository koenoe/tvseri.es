import { useSyncExternalStore } from 'react';

const subscribe = () => () => undefined;

/**
 * A key for the links of an island whose marks follow the route only in
 * their attributes (the profile tabs, Library's shelves). A click elsewhere
 * hydrates its own island first and can start a navigation before this one
 * hydrates; this one then hydrates on the new route over the server's HTML
 * for the old one, and React keeps the server's attributes (the old link
 * stays marked). The key changes once hydrated, so the links mount again
 * from the route they are on. A client mount gets 'client' at once.
 */
export default function useHydratedKey(): 'client' | 'server' {
  return useSyncExternalStore(
    subscribe,
    () => 'client',
    () => 'server',
  );
}
