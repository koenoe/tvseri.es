import 'server-only';

import { apiFetch } from '@/lib/api/client';

export type FollowState = Readonly<{
  /** The viewer follows the owner: Following / Follow */
  following: boolean;
  /** The owner follows the viewer: "Follows you" */
  followsYou: boolean;
}>;

/** Both directions of the follow between a visitor and a profile's owner */
export async function readFollowState(
  accessToken: string,
  viewerId: string,
  ownerId: string,
): Promise<FollowState> {
  const follows = (id: string, fid: string) =>
    apiFetch<Readonly<{ value: boolean }>>('/user/:id/following/:fid', {
      accessToken,
      params: { fid, id },
    });
  const [following, followsYou] = await Promise.all([
    follows(viewerId, ownerId),
    follows(ownerId, viewerId),
  ]);
  return { following: following.value, followsYou: followsYou.value };
}
