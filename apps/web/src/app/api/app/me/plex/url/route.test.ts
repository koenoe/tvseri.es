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
  vi.stubEnv('SITE_URL', 'https://www.tvseri.es');
});

const { POST } = await import('./route');

/** Plainly not a real token: the repo is public */
const TOKEN = 'not-a-real-token-0000000';

const reveal = () =>
  POST(appRequest('/me/plex/url', { method: 'POST' }), undefined);

const answerToken = (answer: Response) =>
  answerApiReads(['/webhook/type/plex'], () => answer.clone());

describe('POST /api/app/me/plex/url', () => {
  it('answers the whole URL, never kept: no-store, no ETag', async () => {
    answerToken(Response.json({ token: TOKEN }));
    const res = await reveal();
    expect(res.status).toBe(200);
    expect(res.headers.get('Cache-Control')).toBe('private, no-store');
    expect(res.headers.get('ETag')).toBeNull();
    const body = await res.json();
    expect(body).toEqual({
      url: `https://www.tvseri.es/api/webhooks/scrobble/plex?token=${TOKEN}`,
    });
    await expectContract('plex-url', 'url', body);
  });

  it('is a 404 before a URL was created', async () => {
    answerToken(Response.json({ token: null }));
    expect((await reveal()).status).toBe(404);
  });

  it('passes AccountGone through, and a failed read as one', async () => {
    answerToken(Response.json({ message: 'AccountGone' }, { status: 401 }));
    const res = await reveal();
    expect(res.status).toBe(401);
    expect(await res.json()).toEqual({ error: 'AccountGone' });
    answerToken(Response.json({ message: 'down' }, { status: 503 }));
    expect((await reveal()).status).toBe(502);
  });
});
