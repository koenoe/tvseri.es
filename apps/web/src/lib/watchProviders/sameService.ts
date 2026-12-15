import type { WatchProvider } from '@tvseri.es/schemas';
import { connectionServiceOf } from '@tvseri.es/utils';

type Named = Pick<WatchProvider, 'id' | 'name'>;

/**
 * Whether a list holds a provider: by id, or as the same connectable service
 * under another region's id (Prime Video is 9 in one region, 119 in another)
 */
export function holdsService(
  list: ReadonlyArray<Named>,
): (provider: Named) => boolean {
  const ids = new Set(list.map((p) => p.id));
  const services = new Set(list.flatMap((p) => connectionServiceOf(p) ?? []));
  return (provider) => {
    const service = connectionServiceOf(provider);
    return ids.has(provider.id) || (service !== null && services.has(service));
  };
}
