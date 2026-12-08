import {
  AppProfileWatchProvidersInputSchema,
  type AppProfileWatchProvidersResult,
  type WatchProvider,
  type WatchProviderInput,
} from '@tvseri.es/schemas';
import * as v from 'valibot';

import { setServicesFor } from '@/lib/account/services';
import { apiFetch } from '@/lib/api/client';
import { regionFromParam } from '@/lib/geo';

import { appError, appRoute } from '../../_lib/appRoute';
import {
  formatWatchesOn,
  optionalProfileRead,
} from '../../_lib/profile/profileUser';

/**
 * `PUT /api/app/me/watch-providers`: save selected streaming services for the
 * signed-in member (used by Overview's Get started step 1 and settings).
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
    const region =
      user?.country || regionFromParam(req.nextUrl.searchParams.get('region'));
    const regionProviders =
      (await optionalProfileRead(
        apiFetch<ReadonlyArray<WatchProvider>>('/discover/watch-providers', {
          query: { region },
        }),
      )) ?? [];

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
      if (match) {
        watchProviders.push({
          id: match.id,
          logoPath: match.logoPath,
          name: match.name,
        });
      }
    }

    const saved = await setServicesFor(viewer, { watchProviders });
    if (!saved.ok) {
      return appError('Failed', 502);
    }
    return formatWatchesOn(saved.data);
  },
);
