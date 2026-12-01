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
  sameService,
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

/**
 * `list` with every linked service in it: if it syncs, it's one of the
 * member's services. One that's missing joins at the end, as a link adds it,
 * within the list's cap.
 */
export const withLinkedServices = (
  list: ReadonlyArray<WatchProvider>,
  linked: ReadonlyArray<ConnectionService>,
): WatchProvider[] => {
  const missing = linked
    .map((service) => CONNECTION_PROVIDERS[service])
    .filter((provider) => !list.some((p) => sameService(p, provider)))
    .map((provider) => toWatchProvider(provider));
  return [...list, ...missing].slice(0, MAX_WATCH_PROVIDERS);
};
