import { connectionServiceOf } from '@tvseri.es/utils';

import { APP_NAMES } from '@/components/brand/appNames';

/**
 * A service's name where the member manages it: a connectable one by its
 * app's name ("Prime Video", "Disney+"), as Connected apps calls it, not
 * TMDB's ("Amazon Prime Video", "Disney Plus"); any other by TMDB's
 */
export const serviceName = (
  provider: Readonly<{ id: number; name: string }>,
): string => {
  const service = connectionServiceOf(provider);
  return service ? APP_NAMES[service] : provider.name;
};
