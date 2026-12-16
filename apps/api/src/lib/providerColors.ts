import { WATCH_PROVIDER_PREDEFINED_COLOR } from '@tvseri.es/constants';
import { UNKNOWN_COLOR } from '@tvseri.es/utils';

import { detectDominantColorsFromImages } from '@/lib/detectDominantColorFromImage';

/**
 * The services with their colours: a service's own, else its logo's
 * (detected once, cached), else the unknown colour. Region lists, a member's
 * saved services and Stats' services alike: a colour is never a client's.
 */
export const withProviderColors = async <
  P extends Readonly<{ logoPath?: string | null; name: string }>,
>(
  watchProviders: ReadonlyArray<P>,
): Promise<Array<P & { color: string }>> => {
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
