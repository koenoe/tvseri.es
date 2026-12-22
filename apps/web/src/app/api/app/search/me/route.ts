import { type AppSearchMe, MemberHandleSchema } from '@tvseri.es/schemas';
import * as v from 'valibot';

import { memberByHandle } from '@/lib/search/memberByHandle';

import { appRoute } from '../../_lib/appRoute';

/**
 * `GET /api/app/search/me?q=`: the signed-in viewer's overlay for Search,
 * the exact `@handle` member when `q` starts with `@` and is a valid handle
 */
export const GET = appRoute(async (viewer, req): Promise<AppSearchMe> => {
  const raw = (req.nextUrl.searchParams.get('q') ?? '').trim();
  const wantsMember = raw.startsWith('@');
  const parsedHandle = wantsMember
    ? v.safeParse(MemberHandleSchema, raw)
    : null;

  const member = parsedHandle?.success
    ? await memberByHandle(viewer.accessToken, parsedHandle.output)
    : null;

  return {
    members: member ? [{ id: member.id, username: member.username }] : [],
  };
});
