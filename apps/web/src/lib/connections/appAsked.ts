import { CONNECTION_SERVICES } from '@tvseri.es/schemas';
import type { AppBrand } from '@/lib/connections/services';

/**
 * `?app=`: the card a link asked for (History's tag: "open Netflix in
 * Connected apps"), a connectable service or Plex; anything else asks for
 * none: nothing opens on its own
 */
export function appAsked(
  value: string | ReadonlyArray<string> | undefined,
): AppBrand | null {
  const first = Array.isArray(value) ? value[0] : value;
  return first === 'plex' ||
    CONNECTION_SERVICES.some((service) => service === first)
    ? (first as AppBrand)
    : null;
}
