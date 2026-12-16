import { beforeEach, describe, expect, it, vi } from 'vitest';

import {
  answerApiReads,
  appRequest,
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

beforeEach(async () => {
  await useStubApi();
  authClient.verify.mockImplementation(verifyStubToken);
});

const { POST, DELETE } = await import('./route');

const call = (method: 'DELETE' | 'POST', body: unknown) =>
  (method === 'POST' ? POST : DELETE)(
    appRequest('/me/connections/link-code', {
      body: JSON.stringify(body),
      method,
    }),
    undefined,
  );

/** What the API was asked at the code's route */
const answerCode = (answer: () => Response) => {
  const asked: unknown[] = [];
  answerApiReads(['/me/connections/link-code'], ({ body, method }) => {
    asked.push({ body, method });
    return answer();
  });
  return asked;
};

describe('POST /api/app/me/connections/link-code', () => {
  it('mints a code and says where the app signs in, as which browser, and in which words', async () => {
    const expiresAt = Date.now() + 300_000;
    const asked = answerCode(() =>
      Response.json({ code: '4829', expiresAt }, { status: 201 }),
    );
    const res = await call('POST', { service: 'netflix' });
    expect(res.status).toBe(200);
    expect(res.headers.get('cache-control')).toBe('private, no-store');
    expect(asked).toEqual([{ body: { service: 'netflix' }, method: 'POST' }]);
    const body = await res.json();
    expect(body.signIn).toMatchObject({
      cookieDomain: 'netflix.com',
      sessionCookie: 'NetflixId',
      url: 'https://www.netflix.com/',
    });
    expect(body.signIn.userAgent).toMatch(/\(Macintosh;.*Safari\//);
    expect(body.signIn.words.title).toBe('Connect Netflix');
    await expectContract('connections-link-code', 'netflix', body);
  });

  it('mints nothing for a service the app can’t read yet, so the viewer’s live code stays', async () => {
    const asked = answerCode(() => Response.json({}, { status: 500 }));
    const res = await call('POST', { service: 'disney' });
    expect(res.status).toBe(400);
    expect(asked).toEqual([]);
  });

  it('refuses a service that isn’t one', async () => {
    expect((await call('POST', { service: 'myspace' })).status).toBe(400);
  });
});

describe('DELETE /api/app/me/connections/link-code', () => {
  it('cancels the code the app held', async () => {
    const asked = answerCode(() => new Response(null, { status: 204 }));
    const res = await call('DELETE', { code: '4829' });
    expect(res.status).toBe(204);
    expect(asked).toEqual([{ body: { code: '4829' }, method: 'DELETE' }]);
  });
});
