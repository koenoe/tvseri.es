import type { WatchProvider } from '@tvseri.es/schemas';
import { connectionServiceOf } from '@tvseri.es/utils';

import { fill, WELCOME_COPY } from './copy';

/**
 * The welcome's line for the member's services that can't connect yet
 * ("Apple TV+ can't be connected yet…"); null when every one can
 */
export function unconnectableLine(
  picked: ReadonlyArray<Pick<WatchProvider, 'id' | 'name'>>,
): string | null {
  const names = picked
    .filter((provider) => connectionServiceOf(provider) === null)
    .map((provider) => provider.name);
  return names.length > 0
    ? fill(WELCOME_COPY.history.unconnectable, { services: names.join(', ') })
    : null;
}
