import {
  AppConnectionLinkInputSchema,
  type AppConnectionLinkReply,
  ConnectionLinkReplySchema,
  ConnectionServiceSchema,
  isSignInCookie,
} from '@tvseri.es/schemas';
import * as v from 'valibot';

import {
  clientAddress,
  codeRefusal,
} from '@/app/api/connections/[service]/link/linkForward';
import { ApiError, apiFetch } from '@/lib/api/client';

import { appError, appRoute } from '../../../../_lib/appRoute';
import {
  linkCodeAnswer,
  linkRefusal,
} from '../../../../_lib/settings/connectionsAnswer';

/**
 * The API's test read has 11 seconds, its function 15: past the read's
 * budget its refusal still arrives, before the function's end (as the
 * extension's forward).
 */
const LINK_TIMEOUT_MS = 14_000;

type Context = Readonly<{ params: Promise<{ service: string }> }>;

/**
 * `POST /api/app/me/connections/:service/link`: the session the app read
 * from its web view when the member pressed Done, with the code it minted.
 * The extension's API route: one real read through the service's reader
 * proves the session before anything is stored. The code must be this
 * viewer's, and the link is stored as the app's. Only the service's own
 * cookies go on; the sync reads as the web view the session came from. A
 * refusal is the link's verdict, worded for the app.
 */
export const POST = appRoute(
  async (
    viewer,
    req,
    { params }: Context,
  ): Promise<AppConnectionLinkReply | Response> => {
    const { service } = await params;
    if (!v.is(ConnectionServiceSchema, service)) {
      return appError('NotFound', 404);
    }
    const input = v.safeParse(
      AppConnectionLinkInputSchema,
      await req.json().catch(() => null),
    );
    // The app's sign-in for this service: none, nothing to link
    const signIn = linkCodeAnswer(service, { code: '0000', expiresAt: 0 });
    if (!input.success || !signIn) {
      return appError('InvalidRequest', 400);
    }
    const { code, cookies } = input.output;
    try {
      const reply = await apiFetch('/connections/:service/link', {
        body: {
          address: clientAddress(req),
          code,
          cookies: cookies.filter((cookie) => isSignInCookie(service, cookie)),
          userAgent: signIn.signIn.userAgent,
          userId: viewer.id,
          via: 'app',
        },
        method: 'POST',
        params: { service },
        schema: ConnectionLinkReplySchema,
        timeoutMs: LINK_TIMEOUT_MS,
      });
      return reply.ok
        ? { notice: null, ok: true, profile: reply.profile, spent: true }
        : linkRefusal(service, reply.reason);
    } catch (error) {
      // A 422 carries the API's own reason; a 404 or 400 is the code's, a
      // 429 the limit's. Anything else is a failed request
      if (error instanceof ApiError && error.status === 422) {
        const reply = v.safeParse(ConnectionLinkReplySchema, error.body);
        return linkRefusal(
          service,
          reply.success && !reply.output.ok
            ? reply.output.reason
            : 'test-read-failed',
        );
      }
      const { reason } = codeRefusal(error);
      if (reason === 'unavailable') {
        throw error;
      }
      return linkRefusal(service, reason);
    }
  },
);
