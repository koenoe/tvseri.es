import {
  AppProfileWatchProvidersInputSchema,
  type AppProfileWatchProvidersResult,
  type AppSettingsServices,
} from '@tvseri.es/schemas';

import { setServicesFor } from '@/lib/account/services';
import { toService } from '@/lib/watchProviders/appService';

import { appRoute } from '../../_lib/appRoute';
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
 * signed-in member (the welcome and Settings). The save replaces the whole
 * set, so it is all or nothing, and the API's call: it names each id, and
 * one it doesn't know refuses them all.
 */
export const PUT = appRoute(
  async (viewer, req): Promise<AppProfileWatchProvidersResult> => {
    const { providerIds } = await bodyOf(
      req,
      AppProfileWatchProvidersInputSchema,
    );
    const saved = await setServicesFor(viewer, {
      watchProviders: providerIds.map((id) => ({ id })),
    });
    return {
      ...formatWatchesOn(saved),
      services: saved.map(toService),
    };
  },
);
