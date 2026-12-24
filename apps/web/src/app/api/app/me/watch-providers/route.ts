import {
  AppProfileWatchProvidersInputSchema,
  type AppProfileWatchProvidersResult,
  type AppSettingsServices,
} from '@tvseri.es/schemas';

import { setServicesFor } from '@/lib/account/services';
import { resolveRegionFromParam } from '@/lib/geo';
import { toService } from '@/lib/watchProviders/appService';
import { loadRegionProviders } from '@/lib/watchProviders/regionProviders';

import { appError, appRoute } from '../../_lib/appRoute';
import { bodyOf, memberOf } from '../../_lib/input';
import { formatWatchesOn } from '../../_lib/profile/profileUser';
import { servicesAnswer } from '../../_lib/settings/servicesAnswer';

/** Settings' Streaming services: the region, the member's and the region's services */
export const GET = appRoute(
  async (viewer, req): Promise<AppSettingsServices> => {
    return servicesAnswer(
      await memberOf(viewer),
      req.nextUrl.searchParams.get('region'),
    );
  },
);

/**
 * `PUT /api/app/me/watch-providers`: save selected streaming services for the
 * signed-in member (the welcome and Settings), picked
 * from the region the phone sends as `?region=` when no country is saved.
 * The save replaces the whole set, so it is all or nothing: a region list
 * that can't be read, or a picked id neither it nor the member's list holds,
 * is a 502 and nothing is saved (a partial list would drop a service
 * without a word).
 */
export const PUT = appRoute(
  async (viewer, req): Promise<AppProfileWatchProvidersResult | Response> => {
    const { providerIds } = await bodyOf(
      req,
      AppProfileWatchProvidersInputSchema,
    );

    const user = await viewer.user();
    // The region and the list the reads listed the services from
    // (`servicesAnswer`), so a listed service can be saved
    const regionProviders = await loadRegionProviders(
      resolveRegionFromParam(user, req.nextUrl.searchParams.get('region')),
    );

    const listed = new Set([
      ...(user?.watchProviders ?? []).map(({ id }) => id),
      ...regionProviders.map(({ id }) => id),
    ]);
    if (providerIds.some((id) => !listed.has(id))) {
      return appError('Failed', 502);
    }
    // Ids alone: the API names each service from TMDB
    const watchProviders = providerIds.map((id) => ({ id }));

    const saved = await setServicesFor(viewer, { watchProviders });
    return {
      ...formatWatchesOn(saved),
      services: saved.map(toService),
    };
  },
);
