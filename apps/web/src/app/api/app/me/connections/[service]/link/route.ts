import {
  AppConnectionLinkInputSchema,
  type AppConnectionLinkReply,
  ConnectionLinkReplySchema,
  type ConnectionService,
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
import { linkRefusal } from '../../../../_lib/settings/connectionsAnswer';

/**
 * The API's test read has 11 seconds, its function 15: past the read's
 * budget its refusal still arrives, before the function's end (as the
 * extension's forward).
 */
const LINK_TIMEOUT_MS = 14_000;

type Context = Readonly<{ params: Promise<{ service: string }> }>;

/**
 * `POST /api/app/me/connections/:service/link`: the session the app read from
 * its web view, with the code it minted. The same API route the extension
 * posts to: one real read through the service's reader proves the session
 * before anything is stored. The code is the proof there, as it was minted
 * for this viewer moments before and never shown. Only the service's own
 * cookies go on: whatever else the web view collected on the way (an Apple
 * ID, an Amazon account) stays in the app. A refusal is the link's verdict,
 * worded for the app, not a failed request.
 */
export const POST = appRoute(
  async (
    _viewer,
    req,
    { params }: Context,
  ): Promise<AppConnectionLinkReply | Response> => {
    const { service } = await params;
    if (!v.is(ConnectionServiceSchema, service)) {
      return appError('NotFound', 404);
    }
    const parsed = v.safeParse(
      AppConnectionLinkInputSchema,
      await req.json().catch(() => null),
    );
    if (!parsed.success) {
      return appError('InvalidRequest', 400);
    }
    const { code, storage, userAgent } = parsed.output;
    const refused = (reason: Parameters<typeof linkRefusal>[1]) =>
      linkRefusal(service as ConnectionService, reason);
    try {
      const reply = await apiFetch('/connections/:service/link', {
        body: {
          address: clientAddress(req),
          code,
          cookies: parsed.output.cookies.filter((cookie) =>
            isSignInCookie(service, cookie),
          ),
          ...(storage && { storage }),
          ...(userAgent && { userAgent }),
        },
        method: 'POST',
        params: { service },
        schema: ConnectionLinkReplySchema,
        timeoutMs: LINK_TIMEOUT_MS,
      });
      return reply.ok
        ? { notice: null, ok: true, profile: reply.profile, reason: null }
        : linkRefusal(service, reply.reason);
    } catch (error) {
      // A 422 carries the API's own reason; the rest read as any code's
      if (error instanceof ApiError && error.status === 422) {
        const reply = v.safeParse(ConnectionLinkReplySchema, error.body);
        return refused(
          reply.success && !reply.output.ok
            ? reply.output.reason
            : 'unavailable',
        );
      }
      return refused(codeRefusal(error).reason);
    }
  },
);
