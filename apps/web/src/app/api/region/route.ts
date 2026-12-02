import type { NextRequest } from 'next/server';

import auth from '@/auth';
import { SESSION_COOKIE_NAME } from '@/auth/cookies';
import { resolveRegionFromHeaders } from '@/lib/geo';
import { REGION_CACHE_CONTROL } from '@/lib/region/regionUrl';

/**
 * The viewer's region for Discover's "Streaming in …" line: the saved
 * country when signed in, else Vercel's geo header (`x-vercel-ip-country`),
 * else US (`lib/geo`). It reads the request, so it runs per request (Next
 * docs, "Route Handlers" › "With Cache Components") and keeps the Discover
 * page itself fully static. The browser keeps the answer for a day
 * (`private`, so never a shared cache): one call per browser per day, and a
 * new URL when the viewer signs in or out (`regionUrl`).
 */
export async function GET(req: NextRequest) {
  const { user } = await auth(req);
  if (!user && req.cookies.has(SESSION_COOKIE_NAME)) {
    // A session the proxy kept but `auth()` couldn't read (the auth server
    // or `/me` is down): the geo country could be the wrong one, and the
    // browser would keep it for a day as this viewer's. No line instead,
    // asked again on the next mount (`useRegion`).
    return Response.json(
      { error: 'Unavailable' },
      { headers: { 'Cache-Control': 'private, no-store' }, status: 503 },
    );
  }
  return Response.json(
    { region: resolveRegionFromHeaders(user, req.headers) },
    { headers: { 'Cache-Control': REGION_CACHE_CONTROL } },
  );
}
