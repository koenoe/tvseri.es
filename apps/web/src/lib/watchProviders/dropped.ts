import type { WatchProvider } from '@tvseri.es/schemas';

import { holdsService } from './sameService';

/**
 * The names of the picked services a region doesn't offer, in the member's
 * order: what a region switch leaves out
 */
export function droppedServices(
  selected: ReadonlyArray<Pick<WatchProvider, 'id' | 'name'>>,
  providers: ReadonlyArray<Pick<WatchProvider, 'id' | 'name'>>,
): ReadonlyArray<string> {
  const offered = holdsService(providers);
  return selected
    .filter((provider) => !offered(provider))
    .map((provider) => provider.name);
}
