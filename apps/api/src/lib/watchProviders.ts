import {
  type ConnectionService,
  MAX_WATCH_PROVIDERS,
  type WatchProvider,
  type WatchProviderInput,
  WatchProviderInputSchema,
} from '@tvseri.es/schemas';
import {
  buildLogoImageUrl,
  CONNECTION_PROVIDERS,
  pickedServiceOf,
} from '@tvseri.es/utils';
import * as v from 'valibot';

/** A service as stored and served: `logo` always built here from `logoPath` */
export const toWatchProvider = ({
  color,
  id,
  logoPath,
  name,
}: WatchProviderInput): WatchProvider => ({
  ...(color && { color }),
  id,
  logo: logoPath ? buildLogoImageUrl(logoPath) : '',
  logoPath,
  name,
});

/**
 * A user's stored services as served: the ones that pass the input schema
 * (older writes weren't validated), at most MAX_WATCH_PROVIDERS, with the
 * logo rebuilt. Read-only: the stored item is never rewritten.
 */
export const readWatchProviders = (
  stored: unknown,
): WatchProvider[] | undefined => {
  if (!Array.isArray(stored)) {
    return undefined;
  }
  return stored
    .flatMap((item) => {
      const parsed = v.safeParse(WatchProviderInputSchema, item);
      return parsed.success ? [toWatchProvider(parsed.output)] : [];
    })
    .slice(0, MAX_WATCH_PROVIDERS);
};

/** Where the service itself is listed: a plan of it (Netflix with Ads) is another pick */
const serviceIn = (
  list: ReadonlyArray<WatchProvider>,
  service: ConnectionService,
): number => list.findIndex((p) => pickedServiceOf(p) === service);

/**
 * `list` with every linked service in it: if it syncs, it's one of the
 * member's services. One that's missing goes back to its place in `stored`
 * (a save from a page that dropped it), else to the end, as a link adds it.
 * Past the cap the last services that don't sync make room.
 */
export const withLinkedServices = (
  list: ReadonlyArray<WatchProvider>,
  linked: ReadonlyArray<ConnectionService>,
  stored: ReadonlyArray<WatchProvider> = [],
): WatchProvider[] => {
  const kept = [...list];
  const missing = linked
    .filter((service) => serviceIn(list, service) === -1)
    .map((service) => ({ at: serviceIn(stored, service), service }))
    // stored ones by their place, so each lands where it was
    .sort(
      (a, b) =>
        (a.at === -1 ? Number.POSITIVE_INFINITY : a.at) -
        (b.at === -1 ? Number.POSITIVE_INFINITY : b.at),
    );
  for (const { at, service } of missing) {
    const provider =
      at === -1 ? toWatchProvider(CONNECTION_PROVIDERS[service]) : stored[at];
    if (provider) {
      kept.splice(at === -1 ? kept.length : at, 0, provider);
    }
  }
  for (
    let index = kept.length - 1;
    index >= 0 && kept.length > MAX_WATCH_PROVIDERS;
    index--
  ) {
    const service = pickedServiceOf(kept[index] ?? { id: 0, name: '' });
    if (!service || !linked.includes(service)) {
      kept.splice(index, 1);
    }
  }
  return kept;
};
