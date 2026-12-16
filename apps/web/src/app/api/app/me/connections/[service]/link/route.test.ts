import { beforeEach, describe, expect, it, vi } from 'vitest';

import { VIEWERS } from '../../../../../../../../e2e/stub-api/fixtures/show/store.ts';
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
  const posted: unknown[] = [];
  answerApiReads([/^\/connections\/[a-z]+\/link$/], ({ body }) => {
    posted.push(body);
    return answer();
  });
  return posted;
};

describe('POST /api/app/me/connections/:service/link', () => {
  it('posts the service’s own cookies for this viewer, as the app’s link and as the sign-in’s browser', async () => {
    const posted = answerLink(() =>
      Response.json({ ok: true, profile: 'Robin' }, { status: 201 }),
    );
    const res = await link('netflix', {
      code: '4829',
      cookies: [NETFLIX_ID, AMAZON_SESSION],
    });
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body).toEqual({
      notice: null,
      ok: true,
      profile: 'Robin',
      spent: true,
    });
    expect(posted).toEqual([
      expect.objectContaining({
        code: '4829',
        cookies: [NETFLIX_ID],
        userAgent: expect.stringMatching(/Macintosh/),
        userId: VIEWERS.alex.id,
        via: 'app',
      }),
    ]);
    await expectContract('connections-link', 'linked', body);
  });

  it('words the service’s refusal of the sign-in, the code left for Done again', async () => {
    answerLink(() =>
      Response.json({ ok: false, reason: 'signed-out' }, { status: 422 }),
    );
    const body = await (
      await link('netflix', { code: '4829', cookies: [NETFLIX_ID] })
    ).json();
    expect(body).toMatchObject({ ok: false, spent: false });
    expect(body.notice).toContain('Finish signing in on netflix.com');
    await expectContract('connections-link', 'signed-out', body);
  });

  it('says a code that can’t link any more is spent, so the app mints another', async () => {
    answerLink(() =>
      Response.json({ ok: false, reason: 'bad-code' }, { status: 404 }),
    );
    const body = await (
      await link('netflix', { code: '4829', cookies: [NETFLIX_ID] })
    ).json();
    expect(body).toMatchObject({ ok: false, spent: true });
  });

  it('is a failed request when the API is down, not a verdict', async () => {
    answerLink(() => Response.json({ message: 'down' }, { status: 503 }));
    const res = await link('netflix', { code: '4829', cookies: [NETFLIX_ID] });
    expect(res.status).toBe(502);
    expect(await res.json()).toEqual({ error: 'Failed' });
  });

  it('refuses a body that isn’t a link, and a service the app can’t read yet', async () => {
    expect((await link('netflix', { code: 'abcd', cookies: [] })).status).toBe(
      400,
    );
    expect((await link('disney', { code: '4829', cookies: [] })).status).toBe(
      400,
    );
  });
});
