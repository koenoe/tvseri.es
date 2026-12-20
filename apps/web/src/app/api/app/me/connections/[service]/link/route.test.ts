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

/** Two cookies of the web view's jar, as the app read them at Done */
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
const AMAZON_SESSION = { ...NETFLIX_ID, domain: '.amazon.com', name: 'x' };

const link = (service: string, body: unknown, viewer?: string | null) =>
  POST(
    appRequest(`/me/connections/${service}/link`, {
      body: JSON.stringify(body),
      method: 'POST',
      ...(viewer !== undefined && { viewer }),
    }),
    paramsOf({ service }),
  );

/** The API's answer of the link, and what was posted to it */
const answerLink = (answer: () => Response) => {
  const posted: Array<
    Readonly<{ authorization: string | null; body: unknown; pathname: string }>
  > = [];
  answerApiReads(
    [/^\/me\/connections\/[a-z]+\/link$/],
    ({ body, headers, pathname }) => {
      posted.push({
        authorization: headers.get('authorization'),
        body,
        pathname,
      });
      return answer();
    },
  );
  return posted;
};

describe('POST /api/app/me/connections/:service/link', () => {
  it('posts the service’s own cookies with the viewer’s own token, as the sign-in’s browser, and no code', async () => {
    const posted = answerLink(() =>
      Response.json({ ok: true, profile: 'Robin' }, { status: 201 }),
    );
    const res = await link('netflix', {
      cookies: [NETFLIX_ID, AMAZON_SESSION],
    });
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body).toEqual({ notice: null, ok: true, profile: 'Robin' });
    expect(posted).toEqual([
      {
        authorization: expect.stringMatching(/^Bearer .+/),
        body: {
          cookies: [NETFLIX_ID],
          userAgent: expect.stringMatching(/Macintosh/),
        },
        pathname: '/me/connections/netflix/link',
      },
    ]);
    await expectContract('connections-link', 'linked', body);
  });

  it('words the service’s refusal of the sign-in', async () => {
    answerLink(() =>
      Response.json({ ok: false, reason: 'signed-out' }, { status: 422 }),
    );
    const body = await (
      await link('netflix', { cookies: [NETFLIX_ID] })
    ).json();
    expect(body).toMatchObject({ ok: false, profile: null });
    expect(body.notice).toContain('Finish signing in on netflix.com');
    await expectContract('connections-link', 'signed-out', body);
  });

  it('words the member’s limit as a verdict', async () => {
    answerLink(() =>
      Response.json({ ok: false, reason: 'rate-limited' }, { status: 429 }),
    );
    const body = await (
      await link('netflix', { cookies: [NETFLIX_ID] })
    ).json();
    expect(body).toEqual({
      notice: 'Too many tries. Try again later.',
      ok: false,
      profile: null,
    });
  });

  it('never reaches the API without a valid token', async () => {
    const posted = answerLink(() =>
      Response.json({ ok: true, profile: 'Robin' }, { status: 201 }),
    );
    const res = await link('netflix', { cookies: [NETFLIX_ID] }, null);
    expect(res.status).toBe(401);
    expect(posted).toEqual([]);
  });

  it('is a failed request when the API is down, not a verdict', async () => {
    answerLink(() => Response.json({ message: 'down' }, { status: 503 }));
    const res = await link('netflix', { cookies: [NETFLIX_ID] });
    expect(res.status).toBe(502);
    expect(await res.json()).toEqual({ error: 'Failed' });
  });

  it('refuses a body that isn’t a link, one with a code, and a service the app can’t read yet', async () => {
    expect((await link('netflix', { cookies: 'x' })).status).toBe(400);
    expect(
      (await link('netflix', { code: '4829', cookies: [NETFLIX_ID] })).status,
    ).toBe(400);
    expect((await link('disney', { cookies: [] })).status).toBe(400);
  });
});

describe('a service closed for now (the app’s config)', () => {
  it('is refused, and nothing of the session goes on', async () => {
    const posted = answerLink(() =>
      Response.json({ ok: true, profile: 'Robin' }, { status: 201 }),
    );
    answerApiReads([/^\/config$/], () =>
      Response.json({
        builds: { ios: { minimum: 1, recommended: 1 } },
        connections: { closed: ['netflix'] },
      }),
    );
    const res = await link('netflix', { cookies: [NETFLIX_ID] });
    expect(res.status).toBe(404);
    expect(posted).toEqual([]);
  });
});
