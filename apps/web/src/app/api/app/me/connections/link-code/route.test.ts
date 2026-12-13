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

const mint = (body: unknown) =>
  POST(
    appRequest('/me/connections/link-code', {
      body: JSON.stringify(body),
      method: 'POST',
    }),
    undefined,
  );

/** The API's answers of a minted code, and what was asked of it */
const answerMint = (answer: () => Response) => {
  const asked: unknown[] = [];
  answerApiReads(['/me/connections/link-code'], ({ body, method }) => {
    asked.push({ body, method });
    return answer();
  });
  return asked;
};

describe('POST /api/app/me/connections/link-code', () => {
  it('mints a code and says where the app signs in and reads the session', async () => {
    const expiresAt = Date.now() + 300_000;
    const asked = answerMint(() =>
      Response.json({ code: '4829', expiresAt }, { status: 201 }),
    );

    const res = await mint({ service: 'netflix' });
    expect(res.status).toBe(200);
    expect(res.headers.get('cache-control')).toBe('private, no-store');
    expect(asked).toEqual([{ body: { service: 'netflix' }, method: 'POST' }]);
    const body = await res.json();
    expect(body).toEqual({
      code: '4829',
      expiresAt,
      signIn: {
        cookieDomain: 'netflix.com',
        sessionCookie: 'NetflixId',
        storage: null,
        url: 'https://www.netflix.com/',
      },
    });
    await expectContract('connections-link-code', 'netflix', body);
  });

  it('a manual-sync service’s Sync now asks for its sync, and reads its sign-in from the site’s storage', async () => {
    const since = Date.now() - 90 * 86_400_000;
    const asked = answerMint(() =>
      Response.json(
        { code: '7310', expiresAt: Date.now() + 300_000 },
        { status: 201 },
      ),
    );

    const body = await (
      await mint({ service: 'disney', sync: { since } })
    ).json();

    expect(asked).toEqual([
      { body: { service: 'disney', sync: { since } }, method: 'POST' },
    ]);
    expect(body.signIn).toMatchObject({
      cookieDomain: null,
      sessionCookie: null,
      url: 'https://www.disneyplus.com/home',
    });
    const { origin, read } = body.signIn.storage;
    expect(origin).toBe('https://www.disneyplus.com');
    // The extension's own read, handed over whole: its inputs as its body
    // takes them, by name
    expect(read.arguments).toEqual({
      clientId: 'disney-svod-3d9324fc',
      renewal: {
        clientKey: expect.stringContaining('.'),
        headers: {
          'x-application-version': 'b911b2b2',
          'x-bamsdk-client-id': 'disney-svod-3d9324fc',
          'x-bamsdk-platform': 'javascript/macosx/chrome',
          'x-bamsdk-platform-id': 'browser',
          'x-bamsdk-version': 'b911b2b2-disneyplus-nsx',
          'x-disney-identity-client-id': 'DTCI-DISNEYPLUS.WEB',
          'x-dss-edge-accept': 'vnd.dss.edge+json; version=2',
        },
        url: 'https://disney.api.edge.bamgrid.com/graph/v1/device/graphql',
      },
    });
    const signature = 'const renew = async (clientId, renewal) => {\n';
    const answer =
      '\n};\nreturn JSON.stringify(await renew(clientId, renewal));';
    expect(read.script.startsWith(signature)).toBe(true);
    expect(read.script.endsWith(answer)).toBe(true);
    expect(read.script).not.toContain('arguments.');
    // What leaves the page is the access token and the session's facts: the
    // refresh token stays, and once
    expect(read.script.split('return { access:').length - 1).toBe(1);
    // Why the page may have nothing to read, in the app's own words
    expect(read.failed).toEqual({
      'no-profile': 'Choose a Disney+ profile first.',
      'signed-out': 'Disney+ signed you out. Sign in again.',
      'test-read-failed': 'Disney+ couldn’t be reached. Try again.',
    });
    await expectContract('connections-link-code', 'disney-sync', body);
  });

  it('a run already going is SyncRunning; too soon says when it may', async () => {
    const retryAt = Date.now() + 240_000;
    answerMint(() =>
      Response.json({ message: 'A sync is already running' }, { status: 409 }),
    );
    const running = await mint({ service: 'disney' });
    expect(running.status).toBe(409);
    expect(await running.json()).toEqual({ error: 'SyncRunning' });

    answerMint(() =>
      Response.json(
        { message: 'Synced a moment ago', retryAt },
        { status: 429 },
      ),
    );
    const soon = await mint({ service: 'disney' });
    expect(soon.status).toBe(429);
    expect(await soon.json()).toEqual({ error: 'SyncTooSoon', retryAt });
  });

  it('refuses what isn’t a service, and fails when the API does', async () => {
    expect((await mint({ service: 'plex' })).status).toBe(400);
    expect((await mint(null)).status).toBe(400);
    answerMint(() =>
      Response.json({ message: 'Service Unavailable' }, { status: 503 }),
    );
    const res = await mint({ service: 'netflix' });
    expect(res.status).toBe(502);
    expect(await res.json()).toEqual({ error: 'Failed' });
  });

  it('401s signed out', async () => {
    const res = await POST(
      appRequest('/me/connections/link-code', {
        body: JSON.stringify({ service: 'netflix' }),
        method: 'POST',
        viewer: null,
      }),
      undefined,
    );
    expect(res.status).toBe(401);
  });
});

describe('DELETE /api/app/me/connections/link-code', () => {
  it('stops the code the app still holds; only that code', async () => {
    const asked: unknown[] = [];
    answerApiReads(['/me/connections/link-code'], ({ body, method }) => {
      asked.push({ body, method });
      return new Response(null, { status: 204 });
    });

    const res = await DELETE(
      appRequest('/me/connections/link-code', {
        body: JSON.stringify({ code: '4829' }),
        method: 'DELETE',
      }),
      undefined,
    );

    expect(res.status).toBe(204);
    expect(asked).toEqual([{ body: { code: '4829' }, method: 'DELETE' }]);
  });

  it('refuses a body without a code', async () => {
    const res = await DELETE(
      appRequest('/me/connections/link-code', { body: '{}', method: 'DELETE' }),
      undefined,
    );
    expect(res.status).toBe(400);
  });
});
