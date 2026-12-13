import { AppAddPasskeyInputSchema, type AppPasskeys } from '@tvseri.es/schemas';
import * as v from 'valibot';

import { finishPasskeyAddFor, readPasskeysFor } from '@/lib/account/passkeys';

import { appError, appRoute } from '../../_lib/appRoute';
import {
  passkeyRefusal,
  passkeysAnswer,
  registrationOf,
} from '../../_lib/settings/passkeysAnswer';

/**
 * `GET /api/app/me/passkeys`: Settings' Passkeys, newest first, and whether
 * to offer one after sign-up (`offer`)
 */
export const GET = appRoute(
  async (viewer): Promise<AppPasskeys> =>
    passkeysAnswer(await readPasskeysFor(viewer)),
);

/**
 * `POST /api/app/me/passkeys`: an add's second step, the platform's
 * registration for the challenge `…/options` gave, under the name the app
 * sends (the device's model). Answers the list.
 */
export const POST = appRoute(
  async (viewer, req): Promise<AppPasskeys | Response> => {
    const body: unknown = await req.json().catch(() => null);
    const input = v.safeParse(AppAddPasskeyInputSchema, body);
    if (!input.success) {
      return appError('InvalidRequest', 400);
    }
    const added = await finishPasskeyAddFor(
      viewer,
      registrationOf(input.output),
    );
    return added.ok ? passkeysAnswer(added.data) : passkeyRefusal(added.error);
  },
);
