import {
  AppConnectionLinkInputSchema,
  type AppConnectionLinkReply,
  ConnectionLinkReplySchema,
  isSignInCookie,
} from '@tvseri.es/schemas';
import * as v from 'valibot';

import { ApiError, apiFetch } from '@/lib/api/client';
import { appSignIn } from '@/lib/connections/passCard';
import { readAppConfig } from '../../../../_lib/appConfig';
import { AppNotFound, AppRefusal, appRoute } from '../../../../_lib/appRoute';
import { bodyOf, type ServiceContext, serviceOf } from '../../../../_lib/input';

import { linkRefusal } from '../../../../_lib/settings/connectionsAnswer';

/**
 * The API's test read has 11 seconds, its function 15: past the read's
 * budget its refusal still arrives, before the function's end (as the
 * extension's forward).
 */
const LINK_TIMEOUT_MS = 14_000;

/**
 * `POST /api/app/me/connections/:service/link`: the session the app read
 * from its web view when the member pressed Done, linked by the viewer's
 * own token (`POST /me/connections/:service/link`): no code, as the app is
 * signed in. The same proving read as the extension's link decides before
 * anything is stored. Only the service's own cookies go on; the sync reads
 * as the web view the session came from. A refusal is the link's verdict,
 * worded for the app. A service closed for now (the app's config) isn't
 * there to link.
 */
export const POST = appRoute(
  async (
    viewer,
    req,
    context: ServiceContext,
  ): Promise<AppConnectionLinkReply> => {
    const service = await serviceOf(context);
    const { connections } = await readAppConfig();
    if (connections.closed.includes(service)) {
      throw new AppNotFound();
    }
    const { cookies } = await bodyOf(req, AppConnectionLinkInputSchema);
    // The app's sign-in for this service: none, nothing to link
    const signIn = appSignIn(service);
    if (!signIn) {
      throw new AppRefusal('InvalidRequest', 400);
    }
    try {
      const reply = await apiFetch('/me/connections/:service/link', {
        accessToken: viewer.accessToken,
        body: {
          cookies: cookies.filter((cookie) => isSignInCookie(service, cookie)),
          userAgent: signIn.userAgent,
        },
        method: 'POST',
        params: { service },
        schema: ConnectionLinkReplySchema,
        timeoutMs: LINK_TIMEOUT_MS,
      });
      return reply.ok
        ? { notice: null, ok: true, profile: reply.profile }
        : linkRefusal(service, reply.reason);
    } catch (error) {
      // A 422 carries the API's own reason, a 429 the member's limit.
      // Anything else is a failed request (an ended session among them)
      if (error instanceof ApiError && error.status === 422) {
        const reply = v.safeParse(ConnectionLinkReplySchema, error.body);
        return linkRefusal(
          service,
          reply.success && !reply.output.ok
            ? reply.output.reason
            : 'test-read-failed',
        );
      }
      if (error instanceof ApiError && error.status === 429) {
        return linkRefusal(service, 'rate-limited');
      }
      throw error;
    }
  },
);
