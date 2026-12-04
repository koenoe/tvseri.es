import 'server-only';

import type { WatchProvider } from '@tvseri.es/schemas';
import { cache } from 'react';

import {
  cookieViewerWithProfile,
  type ViewerContext,
} from '@/auth/viewerContext';
import { resolveRegion } from '@/lib/geo';

type ViewerRegion = Readonly<{
  region: string;
  services: ReadonlyArray<WatchProvider>;
}>;

/**
 * The viewer's region (saved country, else the geo header, `lib/geo`) and
 * streaming services, from their profile; a visitor's, or a profile that
 * can't be read, is the geo header's with no services. Reads the headers:
 * inside a Suspense hole only.
 */
export async function regionFor(
  ctx: ViewerContext | null,
): Promise<ViewerRegion> {
  const user = ctx ? await ctx.user() : null;
  return {
    region: await resolveRegion(user),
    services: user?.watchProviders ?? [],
  };
}

/** `regionFor` the cookie's viewer, once per request */
export const getViewerRegion = cache(
  async (): Promise<ViewerRegion> => regionFor(await cookieViewerWithProfile()),
);
