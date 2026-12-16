import type { WatchProvider } from '@tvseri.es/schemas';
import { pickedServiceOf, sameService } from '@tvseri.es/utils';

type Named = Pick<WatchProvider, 'id' | 'name'>;

/**
 * Whether a list holds a provider as the same service: by id or name
 * (`sameService`), or as the same connectable service under another
 * region's id and name (Prime Video is 9 in one region, 119 in another),
 * never as another plan of it (`pickedServiceOf`: Netflix with Ads is its
 * own pick).
 * The one matcher for picks, the reducer and a region switch.
 */
export function holdsService(
  list: ReadonlyArray<Named>,
): (provider: Named) => boolean {
  const services = new Set(list.flatMap((p) => pickedServiceOf(p) ?? []));
  return (provider) => {
    if (list.some((held) => sameService(held, provider))) {
      return true;
    }
    const service = pickedServiceOf(provider);
    return service !== null && services.has(service);
  };
}

/** The ids of a region's providers that the picks hold: the tiles pressed */
export function heldIds(
  picked: ReadonlyArray<Named>,
  providers: ReadonlyArray<Named>,
): ReadonlySet<number> {
  const held = holdsService(picked);
  return new Set(providers.filter(held).map((provider) => provider.id));
}
