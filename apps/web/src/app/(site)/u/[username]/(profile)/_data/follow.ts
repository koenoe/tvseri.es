import 'server-only';

import { tryApi, type Unavailable } from '@/lib/cache/unavailable';
import { type FollowState, readFollowState } from '@/lib/profile/follow';

import type { Profile } from './profile';

/**
 * Both directions of the follow between viewer and owner (visitors only).
 * A timeout or a 5xx is `Unavailable`: the button then says it cannot tell,
 * instead of showing a guess.
 */
export async function loadFollowState(
  profile: Profile,
): Promise<FollowState | Unavailable> {
  if (profile.viewer === 'owner') {
    return { following: false, followsYou: false };
  }
  const { accessToken, user, viewerId } = profile;
  return tryApi(() => readFollowState(accessToken, viewerId, user.id));
}
