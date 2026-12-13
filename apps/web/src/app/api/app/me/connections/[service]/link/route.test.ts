import { AppConnectionLinkInputSchema } from '@tvseri.es/schemas';
import * as v from 'valibot';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import {
  answerApiReads,
  appRequest,
  paramsOf,
  useStubApi,
  verifyStubToken,
} from '../../../../_lib/testing/appCall';
import { expectContract } from '../../../../_lib/testing/contract';

const authClient = vi.hoisted(() => ({ verify: vi.fn() }));
vi.mock('@/auth/client', () => ({ getAuthClient: () => authClient }));
vi.mock('next/cache', () => ({
  cacheLife: () => undefined,
  cacheTag: () => undefined,
}));

beforeEach(async () => {
  await useStubApi();
  authClient.verify.mockImplementation(verifyStubToken);
});

const { POST } = await import('./route');

/** Two cookies of the web view's jar, as the app read them */
const NETFLIX_ID = {
  domain: '.netflix.com',
  expiresDate: 1797000000,
  httpOnly: true,
  name: 'NetflixId',
  path: '/',
  sameSite: 'no_restriction',
  secure: true,
  value: 'v=2',
};
const AMAZON_SESSION = {
  ...NETFLIX_ID,
  domain: '.amazon.com',
  name: 'session-id',
};

const USER_AGENT =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 26_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148';

const link = (service: string, body: unknown) =>
  POST(
    appRequest(`/me/connections/${service}/link`, {
      body: JSON.stringify(body),
      method: 'POST',
    }),
    paramsOf({ service }),
  );

/** The API's answer of the link, and what was posted to it */
const answerLink = (answer: () => Response) => {
  const posted: { body: unknown; pathname: string }[] = [];
  answerApiReads([/^\/connections\/[a-z]+\/link$/], ({ body, pathname }) => {
    posted.push({ body, pathname });
    return answer();
  });
  return posted;
};

describe('POST /api/app/me/connections/:service/link', () => {
  it('posts the code with the service’s own cookies, as the browser the session came from', async () => {
    const posted = answerLink(() =>
      Response.json({ ok: true, profile: 'Robin' }, { status: 201 }),
    );

    const res = await link('netflix', {
      code: '4829',
      cookies: [NETFLIX_ID, AMAZON_SESSION],
      userAgent: USER_AGENT,
    });

    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body).toEqual({
      notice: null,
      ok: true,
      profile: 'Robin',
      reason: null,
    });
    expect(posted).toEqual([
      {
        body: {
          code: '4829',
          // The way to Netflix never signs in with an Amazon account: that cookie stays in the app
          cookies: [NETFLIX_ID],
          userAgent: USER_AGENT,
        },
        pathname: '/connections/netflix/link',
      },
    ]);
    await expectContract('connections-link', 'linked', body);
  });

  it('Paramount+’s cookies are read from its host alone, HBO Max’s from its API’s domain', async () => {
    const posted = answerLink(() =>
      Response.json({ ok: true, profile: null }, { status: 201 }),
    );
    const cookie = { ...NETFLIX_ID, name: 'CBS_COM' };

    await link('paramount', {
      code: '4829',
      cookies: [
        { ...cookie, domain: 'www.paramountplus.com' },
        { ...cookie, domain: '.paramountplus.com' },
      ],
    });
    await link('hbomax', {
      code: '4829',
      cookies: [
        { ...cookie, domain: 'api.hbomax.com' },
        { ...cookie, domain: '.hbomax.com' },
      ],
    });

    // What reached the API for each: the service's own cookies alone, on the domain its table names
    expect(
      posted.map(({ body, pathname }) => ({
        cookies: v
          .parse(AppConnectionLinkInputSchema, body)
          .cookies.map(({ domain }) => domain),
        pathname,
      })),
    ).toEqual([
      {
        cookies: ['www.paramountplus.com'],
        pathname: '/connections/paramount/link',
      },
      { cookies: ['api.hbomax.com'], pathname: '/connections/hbomax/link' },
    ]);
  });

  it('forwards a sign-in kept in the site’s storage', async () => {
    const posted = answerLink(() =>
      Response.json({ ok: true, profile: 'Mickey' }, { status: 201 }),
    );
    const storage = {
      accessToken: 'eyJhbGciOi.header.payload',
      country: 'GB',
      kids: false,
      profileId: 'p-1',
    };

    const body = await (
      await link('disney', { code: '7310', cookies: [], storage })
    ).json();

    expect(body).toEqual({
      notice: null,
      ok: true,
      profile: 'Mickey',
      reason: null,
    });
    expect(posted[0]).toEqual({
      body: { code: '7310', cookies: [], storage },
      pathname: '/connections/disney/link',
    });
  });

  it('the service refusing the session is the link’s verdict, in the app’s words', async () => {
    answerLink(() =>
      Response.json({ ok: false, reason: 'signed-out' }, { status: 422 }),
    );

    const res = await link('netflix', { code: '4829', cookies: [NETFLIX_ID] });

    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body).toEqual({
      notice:
        'Netflix didn’t accept this sign-in. Finish signing in on netflix.com, then try again.',
      ok: false,
      profile: null,
      reason: 'signed-out',
    });
    await expectContract('connections-link', 'signed-out', body);
  });

  it.each([
    [404, 'bad-code', 'The link ran out. Press Connect again to start over.'],
    [429, 'rate-limited', 'Too many tries. Try again later.'],
    [503, 'unavailable', 'tvseri.es couldn’t be reached. Try again shortly.'],
  ])('a %i reads as %s', async (status, reason, notice) => {
    answerLink(() => Response.json({ message: 'No such code' }, { status }));
    const body = await (
      await link('netflix', { code: '0000', cookies: [] })
    ).json();
    expect(body).toEqual({ notice, ok: false, profile: null, reason });
  });

  it('a Sync now on another profile says so, as the popup does', async () => {
    answerLink(() =>
      Response.json({ ok: false, reason: 'profile-changed' }, { status: 422 }),
    );

    const body = await (
      await link('disney', {
        code: '7310',
        cookies: [],
        storage: {
          accessToken: 'a.b.c',
          country: 'GB',
          kids: false,
          profileId: 'p-2',
        },
      })
    ).json();

    expect(body).toEqual({
      notice:
        'Disney+ is on another profile than the one you connected. Switch back to it on disneyplus.com, then try again.',
      ok: false,
      profile: null,
      reason: 'profile-changed',
    });
  });

  it('refuses what it can’t read', async () => {
    expect((await link('plex', { code: '4829', cookies: [] })).status).toBe(
      404,
    );
    expect((await link('netflix', { code: '48', cookies: [] })).status).toBe(
      400,
    );
    expect(
      (
        await link('netflix', {
          code: '4829',
          cookies: [{ name: 'NetflixId' }],
        })
      ).status,
    ).toBe(400);
    expect((await link('netflix', null)).status).toBe(400);
  });

  it('401s signed out', async () => {
    const res = await POST(
      appRequest('/me/connections/netflix/link', {
        body: JSON.stringify({ code: '4829', cookies: [] }),
        method: 'POST',
        viewer: null,
      }),
      paramsOf({ service: 'netflix' }),
    );
    expect(res.status).toBe(401);
  });
});
