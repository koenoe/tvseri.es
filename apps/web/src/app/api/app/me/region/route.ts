import {
  AppRegionInputSchema,
  type AppSettingsServices,
} from '@tvseri.es/schemas';

import { setCountryFor } from '@/lib/account/services';

import { appRoute } from '../../_lib/appRoute';
import { bodyOf, memberOf } from '../../_lib/input';
import { servicesAnswer } from '../../_lib/settings/servicesAnswer';

/**
 * `PUT /api/app/me/region` (`{ region }`): Streaming services' Change, the
 * web's write (`setCountryFor`). Answers the section for the new region, as
 * the web's page reloads with its services; the member's own stay.
 */
export const PUT = appRoute(
  async (viewer, req): Promise<AppSettingsServices> => {
    const { region } = await bodyOf(req, AppRegionInputSchema);
    await setCountryFor(viewer, region);
    return servicesAnswer(
      { ...(await memberOf(viewer)), country: region },
      req.nextUrl.searchParams.get('region'),
    );
  },
);
