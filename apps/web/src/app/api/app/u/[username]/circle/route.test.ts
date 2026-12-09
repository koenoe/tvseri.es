import { beforeEach, describe, expect, it, vi } from 'vitest';

import {
  appRequest,
  paramsOf,
  useStubApi,
  verifyStubToken,
} from '../../../_lib/testing/appCall';
import { expectContract } from '../../../_lib/testing/contract';

const authClient = vi.hoisted(() => ({ verify: vi.fn() }));
vi.mock('@/auth/client', () => ({ getAuthClient: () => authClient }));
vi.mock('next/cache', () => ({
  cacheLife: () => undefined,
  cacheTag: () => undefined,
}));

const { GET } = await import('./route');

beforeEach(async () => {
  await useStubApi();
  authClient.verify.mockImplementation(verifyStubToken);
});

describe('GET /api/app/u/[username]/circle', () => {
  it('returns the owner taste-ranked circle', async () => {
    const res = await GET(
      appRequest('/u/alex/circle'),
      paramsOf({ username: 'alex' }),
    );
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.kind).toBe('owner');
    await expectContract('profile-circle', 'owner', body);
  });

  it('returns visitor following and followers lists', async () => {
    const res = await GET(
      appRequest('/u/juno/circle'),
      paramsOf({ username: 'juno' }),
    );
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.kind).toBe('visitor');
    await expectContract('profile-circle', 'visitor', body);
  });

  it('words the owner’s Circle as the web’s page does', async () => {
    const body = await (
      await GET(appRequest('/u/alex/circle'), paramsOf({ username: 'alex' }))
    ).json();
    expect(body.copy).toEqual({
      capped: null,
      counts: '8 following · 6 followers',
      description:
        'The people you follow, closest taste first. A row opens their profile.',
      // the followers you don't follow back: the mutual ones are tagged above
      followers: { count: 2, empty: null, title: 'Follows you' },
      following: {
        count: 8,
        empty: {
          line: 'Follow someone from their profile; the two people below already follow you.',
          title: 'You don’t follow anyone yet',
        },
        title: 'You follow',
      },
      matchKey: {
        text: 'Series you both favourited count 3, both finished 2, any other shared series 1. Under 5 shared series there is no level yet.',
        title: 'How a match is made',
      },
      title: 'Circle',
    });
    const row = (list: string, username: string) =>
      body[list].find(
        (each: { username: string }) => each.username === username,
      );
    // "Follows you" tags a mutual follow in the following list only
    expect(row('ownerFollowing', 'juno')).toMatchObject({
      sharedLine: '34 shared series',
      tags: ['Follows you'],
    });
    expect(row('ownerFollowing', 'tamsin').tags).toEqual([]);
    expect(row('ownerFollowers', 'sam').tags).toEqual([]);
  });

  it('following nobody: no description, no match key, the followers counted in words', async () => {
    const stub = vi.mocked(fetch).getMockImplementation();
    vi.mocked(fetch).mockImplementation(async (input, init) => {
      const url = new URL(String(input));
      if (url.pathname === '/me/circle/people') {
        const people = await (await stub?.(input, init))?.json();
        return Response.json({ ...people, following: [], followingCount: 0 });
      }
      return (
        stub?.(input, init) ??
        Promise.reject(new Error('unexpected unmocked fetch'))
      );
    });
    const body = await (
      await GET(appRequest('/u/alex/circle'), paramsOf({ username: 'alex' }))
    ).json();
    expect(body.copy).toMatchObject({
      counts: '0 following · 6 followers',
      description: null,
      following: {
        count: 0,
        empty: {
          line: 'Follow someone from their profile; the two people below already follow you.',
          title: 'You don’t follow anyone yet',
        },
      },
      matchKey: null,
    });
  });

  it('words someone else’s Circle with their name, as the web’s page does', async () => {
    const body = await (
      await GET(appRequest('/u/juno/circle'), paramsOf({ username: 'juno' }))
    ).json();
    expect(body.copy).toEqual({
      capped: null,
      counts: '2 following · 1 follower',
      description:
        'Who juno follows, and who follows them. Your own match with each person is on their profile.',
      followers: {
        count: 1,
        empty: { line: null, title: 'Nobody follows juno yet' },
        title: 'Follows juno',
      },
      following: {
        count: 2,
        empty: { line: null, title: 'juno doesn’t follow anyone yet' },
        title: 'juno follows',
      },
      // your match with each person lives on their profile
      matchKey: null,
      title: 'juno’s circle',
    });
    const tagsOf = (list: string, username: string) =>
      body[list].items.find(
        (each: { username: string }) => each.username === username,
      )?.tags;
    expect(tagsOf('visitorFollowers', 'alex')).toEqual(['It’s you']);
    expect(tagsOf('visitorFollowers', 'ivo')).toEqual([]);
  });

  it('requires sign-in and 404s unknown user', async () => {
    expect(
      (
        await GET(
          appRequest('/u/alex/circle', { viewer: null }),
          paramsOf({ username: 'alex' }),
        )
      ).status,
    ).toBe(401);
    expect(
      (
        await GET(
          appRequest('/u/nobody-here/circle'),
          paramsOf({ username: 'nobody-here' }),
        )
      ).status,
    ).toBe(404);
  });
});
