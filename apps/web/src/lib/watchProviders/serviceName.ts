import { connectionServiceOf, pickedServiceOf } from '@tvseri.es/utils';

import { APP_NAMES } from '@/components/brand/appNames';

/**
 * A service's name where the member manages it: a connectable one by its
 * app's name ("Prime Video", "Disney+"), as Connected apps calls it, not
 * TMDB's ("Amazon Prime Video", "Disney Plus"); any other by TMDB's.
 * `plans: 'own'` keeps a plan's own name (`pickedServiceOf`: "Netflix
 * Standard with Ads" is its own pick, never a second "Netflix"): the app's
 * answers name it so; the web's pickers follow with the welcome's web half
 */
export const serviceName = (
  provider: Readonly<{ id: number; name: string }>,
  plans: 'own' | 'service' = 'service',
): string => {
  const service =
    plans === 'own' ? pickedServiceOf(provider) : connectionServiceOf(provider);
  return service ? APP_NAMES[service] : provider.name;
};
