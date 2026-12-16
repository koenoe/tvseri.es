import { type AppSearchMe, MemberHandleSchema } from '@tvseri.es/schemas';
import * as v from 'valibot';

import { fetchLibraryIds } from '@/lib/marking/server/api';
import { memberByHandle } from '@/lib/search/memberByHandle';

import { appRoute } from '../../_lib/appRoute';

/**
 * `GET /api/app/search/me?q=`: the signed-in viewer's overlay for Search:
 * - exact `@handle` member match when `q` starts with `@` and is a valid handle
 * - the viewer's watched series ids for the Watched poster overlay
 */
export const GET = appRoute(async (viewer, req): Promise<AppSearchMe> => {
  const raw = (req.nextUrl.searchParams.get('q') ?? '').trim();
  const wantsMember = raw.startsWith('@');
  const parsedHandle = wantsMember
    ? v.safeParse(MemberHandleSchema, raw)
    : null;

  const [member, library] = await Promise.all([
    parsedHandle?.success
      ? memberByHandle(viewer.accessToken, parsedHandle.output)
      : Promise.resolve(null),
    fetchLibraryIds(viewer.accessToken),
  ]);

  return {
    members: member ? [{ id: member.id, username: member.username }] : [],
    watchedIds: [...(library?.watched ?? [])],
  };
});
