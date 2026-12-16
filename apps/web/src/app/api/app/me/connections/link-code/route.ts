import {
  type AppLinkCode,
  AppLinkCodeCancelSchema,
  AppLinkCodeInputSchema,
  LinkCodeSchema,
} from '@tvseri.es/schemas';
import * as v from 'valibot';

import { apiFetch } from '@/lib/api/client';

import { appError, appRoute } from '../../../_lib/appRoute';
import {
  appSignIn,
  linkCodeAnswer,
} from '../../../_lib/settings/connectionsAnswer';

/**
 * `POST /api/app/me/connections/link-code` (`{ service }`): a code for the
 * service, never shown, and what the app's sign-in needs. The app holds it
 * while the member signs in and hands the session over with it at Done.
 */
export const POST = appRoute(
  async (viewer, req): Promise<AppLinkCode | Response> => {
    const input = v.safeParse(
      AppLinkCodeInputSchema,
      await req.json().catch(() => null),
    );
    if (!input.success) {
      return appError('InvalidRequest', 400);
    }
    const { service } = input.output;
    // Checked before a code is minted: a code minted for nothing would
    // replace the viewer's live one
    const signIn = appSignIn(service);
    if (!signIn) {
      return appError('InvalidRequest', 400);
    }
    const code = await apiFetch('/me/connections/link-code', {
      accessToken: viewer.accessToken,
      body: { service },
      method: 'POST',
      schema: LinkCodeSchema,
    });
    return linkCodeAnswer(code, signIn);
  },
);

/**
 * `DELETE /api/app/me/connections/link-code` (`{ code }`): the sign-in was
 * closed before its link; the code stops working at once.
 */
export const DELETE = appRoute(async (viewer, req): Promise<Response> => {
  const input = v.safeParse(
    AppLinkCodeCancelSchema,
    await req.json().catch(() => null),
  );
  if (!input.success) {
    return appError('InvalidRequest', 400);
  }
  await apiFetch('/me/connections/link-code', {
    accessToken: viewer.accessToken,
    body: { code: input.output.code },
    method: 'DELETE',
  });
  return new Response(null, { status: 204 });
});
