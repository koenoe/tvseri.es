import 'server-only';

import type { User } from '@tvseri.es/schemas';
import type { NextRequest } from 'next/server';

import auth from '@/auth';
import { getViewer, type Viewer } from '@/auth/viewer';

/**
 * Who a request acts for, whatever carries the session: the verified id,
 * the access token, and the profile (`GET /me`: services, country), read
 * only when asked for, and once per request however often it is asked.
 * Code that acts for a viewer takes this instead of reading the cookie
 * itself, so a Bearer adapter (a native app's route handler) can build the
 * same.
 */
export type ViewerContext = Readonly<{
  id: string;
  accessToken: string;
  /** The profile; null when it can't be read (signed out, an outage) */
  user: () => Promise<User | null>;
}>;

/**
 * The cookie's viewer (RSC and server actions) from the token alone
 * (`getViewer()`); its profile is `auth()`, read on the first ask (both
 * deduped per request)
 */
export async function cookieViewer(): Promise<ViewerContext | null> {
  const viewer = await getViewer();
  return viewer
    ? {
        accessToken: viewer.accessToken,
        id: viewer.id,
        user: async () => (await auth()).user,
      }
    : null;
}

/**
 * The cookie's viewer with the profile read first (`auth()`): for a write
 * that needs it anyway, so the token check and `GET /me` run side by side
 */
export async function cookieViewerWithProfile(): Promise<ViewerContext | null> {
  const session = await auth();
  // an empty token is no session, whatever the profile says
  if (!session.user || !session.accessToken) {
    return null;
  }
  const { user } = session;
  return {
    accessToken: session.accessToken,
    id: user.id,
    user: async () => user,
  };
}

/**
 * A route handler's viewer, from the one its adapter verified
 * (`viewerRoute`): the profile is `auth(req)`, read on the first ask and
 * kept for the rest of the request (a route handler has no `cache()`)
 */
export function routeViewer(viewer: Viewer, req: NextRequest): ViewerContext {
  let profile: Promise<User | null> | null = null;
  return {
    accessToken: viewer.accessToken,
    id: viewer.id,
    user: () => {
      profile ??= auth(req).then((session) => session.user);
      return profile;
    },
  };
}
