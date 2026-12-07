import {
  type AppSearchMe,
  MemberHandleSchema,
  MemberMatchSchema,
} from '@tvseri.es/schemas';
import * as v from 'valibot';

import { apiFetch } from '@/lib/api/client';
import { fetchLibraryIds } from '@/lib/marking/server/api';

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
      ? apiFetch('/me/member', {
          accessToken: viewer.accessToken,
          notFound: 'null',
          query: { username: parsedHandle.output },
          schema: MemberMatchSchema,
        }).catch(() => null)
      : Promise.resolve(null),
    fetchLibraryIds(viewer.accessToken).catch(() => null),
  ]);

  return {
    members: member ? [{ id: member.id, username: member.username }] : [],
    watchedIds: [...(library?.watched ?? [])],
  };
});
