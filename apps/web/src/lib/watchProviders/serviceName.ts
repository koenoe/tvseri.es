import { pickedServiceOf } from '@tvseri.es/utils';

import { APP_NAMES } from '@/components/brand/appNames';

/**
 * A service's name where the member picks or manages it: a connectable one
 * by its app's name ("Prime Video", "Disney+"), as Connected apps calls it,
 * not TMDB's ("Amazon Prime Video", "Disney Plus"); any other by TMDB's. A
 * plan keeps its own (`pickedServiceOf`: "Netflix Standard with Ads" is its
 * own pick, so never a second "Netflix")
 */
export const serviceName = (
  provider: Readonly<{ id: number; name: string }>,
): string => {
  const service = pickedServiceOf(provider);
  return service ? APP_NAMES[service] : provider.name;
};
