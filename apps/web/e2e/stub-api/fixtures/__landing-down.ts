import type { StubRoute } from '../types.ts';
import { fail } from './user-profile/http.ts';

/**
 * Landings whose facts are always down, so their hero is the failed one
 * from the start (`discover-overflow.spec.ts`): genre prerenders every
 * slug, so a fault a test sets would come after the page was made. No other
 * spec opens them. The file name sorts first, so it answers before the
 * landings' own fixtures.
 */
const DOWN: ReadonlySet<string> = new Set(['genre/western', 'network/bbc-one']);

export const routes: StubRoute[] = [
  {
    handle: ({ params }) =>
      DOWN.has(`${params.type}/${params.slug}`)
        ? fail(503, 'Service Unavailable')
        : undefined,
    path: '/discover/landing/:type/:slug/facts',
  },
];
