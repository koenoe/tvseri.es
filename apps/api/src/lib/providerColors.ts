import { WATCH_PROVIDER_PREDEFINED_COLOR } from '@tvseri.es/constants';
import { providerKeyOf, UNKNOWN_COLOR } from '@tvseri.es/utils';

import { detectDominantColorsFromImages } from '@/lib/detectDominantColorFromImage';
import { readableColor } from '@/lib/groundColor';

/**
 * The services with their colours: a service's own, else its logo's
 * (detected once, cached), else the unknown colour. Region lists, a member's
 * saved services and Stats' services alike: a colour is never a client's.
 */
export const withProviderColors = async <
  P extends Readonly<{
    id?: number | null;
    logoPath?: string | null;
    name: string;
  }>,
>(
  watchProviders: ReadonlyArray<P>,
): Promise<Array<P & { color: string }>> => {
  const ownColor = (provider: P) =>
    WATCH_PROVIDER_PREDEFINED_COLOR[providerKeyOf(provider)];
  // Only providers without a predefined colour need a (cached) detection
  const detectedColors = await detectDominantColorsFromImages({
    paths: watchProviders.flatMap((provider) =>
      !ownColor(provider) && provider.logoPath ? [provider.logoPath] : [],
    ),
    rule: readableColor,
    size: 'w92',
  });

  return watchProviders.map((provider) => ({
    ...provider,
    color:
      ownColor(provider) ||
      (provider.logoPath ? detectedColors.get(provider.logoPath) : undefined) ||
      UNKNOWN_COLOR,
  }));
};
