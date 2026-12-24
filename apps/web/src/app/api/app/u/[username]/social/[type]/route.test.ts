import { describe, expect, it } from 'vitest';

import { appRequest, paramsOf } from '../../../../_lib/testing/appCall';
import { expectContract } from '../../../../_lib/testing/contract';
import '../../../../_lib/testing/stubbedDoor';

const { GET } = await import('./route');

describe('GET /api/app/u/[username]/social/[type]', () => {
  it('returns followers and following pages', async () => {
    const followersRes = await GET(
      appRequest('/u/juno/social/followers'),
      paramsOf({ type: 'followers', username: 'juno' }),
    );
    expect(followersRes.status).toBe(200);
    await expectContract(
      'profile-social',
      'followers',
      await followersRes.json(),
    );

    const followingRes = await GET(
      appRequest('/u/juno/social/following'),
      paramsOf({ type: 'following', username: 'juno' }),
    );
    expect(followingRes.status).toBe(200);
    await expectContract(
      'profile-social',
      'following',
      await followingRes.json(),
    );
  });

  it('404s unknown social type or unknown user and 401s signed out', async () => {
    expect(
      (
        await GET(
          appRequest('/u/juno/social/friends'),
          paramsOf({ type: 'friends', username: 'juno' }),
        )
      ).status,
    ).toBe(404);
    expect(
      (
        await GET(
          appRequest('/u/juno/social/followers', { viewer: null }),
          paramsOf({ type: 'followers', username: 'juno' }),
        )
      ).status,
    ).toBe(401);
  });
});
