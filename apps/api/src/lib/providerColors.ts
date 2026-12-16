import { WATCH_PROVIDER_PREDEFINED_COLOR } from '@tvseri.es/constants';
import type { WatchProvider } from '@tvseri.es/schemas';
import { UNKNOWN_COLOR } from '@tvseri.es/utils';

import { detectDominantColorsFromImages } from '@/lib/detectDominantColorFromImage';

/**
 * The services with their colours: a service's own, else its logo's
 * (detected once, cached), else the unknown colour. Region lists and a
 * member's saved services both: a colour is never a client's.
 */
export const withProviderColors = async (
  watchProviders: ReadonlyArray<WatchProvider>,
): Promise<WatchProvider[]> => {
  // Only providers without a predefined colour need a (cached) detection
  const detectedColors = await detectDominantColorsFromImages({
    paths: watchProviders.flatMap((provider) =>
      !WATCH_PROVIDER_PREDEFINED_COLOR[provider.name] && provider.logoPath
        ? [provider.logoPath]
        : [],
    ),
    size: 'w92',
  });

  return watchProviders.map((provider) => ({
    ...provider,
    color:
      WATCH_PROVIDER_PREDEFINED_COLOR[provider.name] ||
      (provider.logoPath ? detectedColors.get(provider.logoPath) : undefined) ||
      UNKNOWN_COLOR,
  }));
};
