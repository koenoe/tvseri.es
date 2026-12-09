import {
  AppRegionInputSchema,
  type AppSettingsServices,
} from '@tvseri.es/schemas';
import * as v from 'valibot';

import { setCountryFor } from '@/lib/account/services';
import { ApiError } from '@/lib/api/client';

import { appError, appRoute } from '../../_lib/appRoute';
import { servicesAnswer } from '../../_lib/settings/servicesAnswer';

/**
 * `PUT /api/app/me/region` (`{ region }`): Streaming services' Change, the
 * web's write (`setCountryFor`). Answers the section for the new region, as
 * the web's page reloads with its services; the member's own stay.
 */
export const PUT = appRoute(
  async (viewer, req): Promise<AppSettingsServices | Response> => {
    const body: unknown = await req.json().catch(() => null);
    const input = v.safeParse(AppRegionInputSchema, body);
    if (!input.success) {
      return appError('InvalidRequest', 400);
    }
    const { region } = input.output;
    const saved = await setCountryFor(viewer, region);
    if (!saved.ok) {
      return saved.error === 'unauthenticated'
        ? appError('Unauthorized', 401)
        : appError('Failed', 502);
    }
    const user = await viewer.user();
    if (!user) {
      throw new ApiError(404, 'UserNotFound');
    }
    return servicesAnswer(
      { ...user, country: region },
      req.nextUrl.searchParams.get('region'),
    );
  },
);
