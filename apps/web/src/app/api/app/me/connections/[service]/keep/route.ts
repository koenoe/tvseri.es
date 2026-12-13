import {
  type AppProfileWatchProvidersResult,
  ConnectionServiceSchema,
  UserSchema,
  type WatchProvider,
} from '@tvseri.es/schemas';
import * as v from 'valibot';
import { setServicesFor } from '@/lib/account/services';
import { apiFetch } from '@/lib/api/client';
import { withServiceKept } from '@/lib/watchProviders/keep';

import { appError, appRoute } from '../../../../_lib/appRoute';
import { formatWatchesOn } from '../../../../_lib/profile/profileUser';
import { toService } from '../../../../_lib/settings/servicesAnswer';

type Context = Readonly<{ params: Promise<{ service: string }> }>;

/** A place in the member's list (0-based), as Disconnect's `removedAt` gave it */
const PlaceSchema = v.strictObject({
  at: v.pipe(v.number(), v.integer(), v.minValue(0)),
});

/**
 * `POST /api/app/me/connections/:service/keep`: Undo of Disconnect's "Also
 * remove … from Your services": the service back in the member's list where it
 * left (the web's `keepInServices`). Answers as saving the list does, with the
 * list the API kept.
 */
export const POST = appRoute(
  async (
    viewer,
    req,
    { params }: Context,
  ): Promise<AppProfileWatchProvidersResult | Response> => {
    const { service } = await params;
    const body: unknown = await req.json().catch(() => null);
    if (!v.is(ConnectionServiceSchema, service) || !v.is(PlaceSchema, body)) {
      return appError('InvalidRequest', 400);
    }
    let list: ReadonlyArray<WatchProvider>;
    try {
      ({ watchProviders: list = [] } = await apiFetch('/me', {
        accessToken: viewer.accessToken,
        schema: UserSchema,
      }));
    } catch {
      return appError('Failed', 502);
    }
    const back = withServiceKept(list, service, body.at);
    const saved =
      back === null
        ? { data: list, ok: true }
        : await setServicesFor(viewer, { watchProviders: [...back] });
    if (!saved.ok) {
      return appError('Failed', 502);
    }
    return {
      ...formatWatchesOn(saved.data),
      services: saved.data.map(toService),
    };
  },
);
