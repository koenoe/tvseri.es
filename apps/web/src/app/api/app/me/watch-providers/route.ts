import {
  AppProfileWatchProvidersInputSchema,
  type AppProfileWatchProvidersResult,
  type AppSettingsServices,
  type WatchProvider,
  type WatchProviderInput,
} from '@tvseri.es/schemas';
import * as v from 'valibot';

import { setServicesFor } from '@/lib/account/services';
import { ApiError, apiFetch } from '@/lib/api/client';
import { resolveRegionFromHeaders } from '@/lib/geo';

import { appError, appRoute } from '../../_lib/appRoute';
import { formatWatchesOn } from '../../_lib/profile/profileUser';
import { servicesAnswer, toService } from '../../_lib/settings/servicesAnswer';

/** Settings' Streaming services: the region, the member's and the region's services */
export const GET = appRoute(
  async (viewer, req): Promise<AppSettingsServices> => {
    const user = await viewer.user();
    if (!user) {
      throw new ApiError(404, 'UserNotFound');
    }
    return servicesAnswer(user, req.headers);
  },
);

/**
 * `PUT /api/app/me/watch-providers`: save selected streaming services for the
 * signed-in member (used by Overview's Get started step 1 and settings).
 * The save replaces the whole set, so it is all or nothing: a region list
 * that can't be read, or a picked id it can't name, is a 502 and nothing is
 * saved (a partial list would drop a service without a word).
 */
export const PUT = appRoute(
  async (viewer, req): Promise<AppProfileWatchProvidersResult | Response> => {
    let body: unknown;
    try {
      body = await req.json();
    } catch {
      return appError('InvalidRequest', 400);
    }
    const parsed = v.safeParse(AppProfileWatchProvidersInputSchema, body);
    if (!parsed.success) {
      return appError('InvalidRequest', 400);
    }

    const user = await viewer.user();
    // The region the read listed the services for (`servicesAnswer`)
    const region = resolveRegionFromHeaders(user, req.headers);
    const regionProviders = await apiFetch<ReadonlyArray<WatchProvider>>(
      '/discover/watch-providers',
      { query: { region } },
    );

    const byId = new Map<number, WatchProvider>();
    for (const p of user?.watchProviders ?? []) {
      byId.set(p.id, p);
    }
    for (const p of regionProviders) {
      byId.set(p.id, p);
    }

    const watchProviders: WatchProviderInput[] = [];
    for (const id of parsed.output.providerIds) {
      const match = byId.get(id);
      if (!match) {
        return appError('Failed', 502);
      }
      watchProviders.push({
        id: match.id,
        logoPath: match.logoPath,
        name: match.name,
      });
    }

    const saved = await setServicesFor(viewer, { watchProviders });
    if (!saved.ok) {
      return appError('Failed', 502);
    }
    return {
      ...formatWatchesOn(saved.data),
      services: saved.data.map(toService),
    };
  },
);
