import 'server-only';

import type { NextRequest } from 'next/server';

import { privateJson } from '@/app/api/_lib/answers';
import { fetchMe } from '@/auth/me';
import type { Viewer } from '@/auth/viewer';
import { resolveRegionFromHeaders } from '@/lib/geo';

/**
 * The welcome's reads need the member's services and region (`GET /me`,
 * never cached: a service picked a moment ago counts), as the App API's
 * welcome routes read them (`viewer.user()`)
 */
export async function welcomeViewer(viewer: Viewer, req: NextRequest) {
  const user = await fetchMe(viewer.accessToken);
  if (!user) {
    return privateJson({ error: 'UserNotFound' }, 404);
  }
  return {
    accessToken: viewer.accessToken,
    providers: user.watchProviders ?? [],
    region: resolveRegionFromHeaders(user, req.headers),
  };
}
