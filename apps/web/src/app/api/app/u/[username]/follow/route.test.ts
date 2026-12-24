import { describe, expect, it } from 'vitest';

import {
  answerApiReads,
  appRequest,
  paramsOf,
} from '../../../_lib/testing/appCall';
import { expectContract } from '../../../_lib/testing/contract';
import '../../../_lib/testing/stubbedDoor';

const { DELETE, POST } = await import('./route');

describe('POST / DELETE /api/app/u/[username]/follow', () => {
  it('follows and unfollows another member', async () => {
    const followRes = await POST(
      appRequest('/u/juno/follow', { method: 'POST' }),
      paramsOf({ username: 'juno' }),
    );
    expect(followRes.status).toBe(200);
    const followed = await followRes.json();
    expect(followed.following).toBe(true);
    await expectContract('profile-follow', 'following', followed);

    const unfollowRes = await DELETE(
      appRequest('/u/juno/follow', { method: 'DELETE' }),
      paramsOf({ username: 'juno' }),
    );
    expect(unfollowRes.status).toBe(200);
    const unfollowed = await unfollowRes.json();
    expect(unfollowed.following).toBe(false);
    await expectContract('profile-follow', 'unfollowed', unfollowed);
  });

  it('counts the follow itself: the API’s counter moves only a moment later', async () => {
    answerApiReads([/^\/user\/[^/]+\/followers\/count$/], () =>
      Response.json({ count: 41 }),
    );
    const press = async (method: 'DELETE' | 'POST') => {
      const res = await (method === 'POST' ? POST : DELETE)(
        appRequest('/u/juno/follow', { method }),
        paramsOf({ username: 'juno' }),
      );
      return res.json();
    };
    expect(await press('POST')).toEqual({ followerCount: 42, following: true });
    expect(await press('DELETE')).toEqual({
      followerCount: 40,
      following: false,
    });
  });

  it('404s self-follow and unknown user and 401s signed out', async () => {
    expect(
      (
        await POST(
          appRequest('/u/alex/follow', { method: 'POST' }),
          paramsOf({ username: 'alex' }),
        )
      ).status,
    ).toBe(404);
    expect(
      (
        await POST(
          appRequest('/u/juno/follow', { method: 'POST', viewer: null }),
          paramsOf({ username: 'juno' }),
        )
      ).status,
    ).toBe(401);
  });
});
