import 'server-only';

import { MemberMatchSchema } from '@tvseri.es/schemas';

import { apiFetch } from '@/lib/api/client';

/**
 * The member with exactly this handle (already a valid `MemberHandleSchema`),
 * or null: the web's search overlay and the app's Search ask the same.
 */
export const memberByHandle = (accessToken: string, handle: string) =>
  apiFetch('/me/member', {
    accessToken,
    notFound: 'null',
    query: { username: handle },
    schema: MemberMatchSchema,
  });
