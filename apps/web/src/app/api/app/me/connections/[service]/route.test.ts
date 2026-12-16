import { beforeEach, describe, expect, it, vi } from 'vitest';

import {
  answerApiReads,
  appRequest,
  paramsOf,
  useStubApi,
  verifyStubToken,
} from '../../../_lib/testing/appCall';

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

const { DELETE } = await import('./route');

const disconnect = (service: string) =>
  DELETE(
    appRequest(`/me/connections/${service}`, { method: 'DELETE' }),
    paramsOf({ service }),
  );

describe('DELETE /api/app/me/connections/:service', () => {
  it('disconnects the service', async () => {
    const asked: string[] = [];
    answerApiReads(['/me/connections/netflix'], ({ method, pathname }) => {
      asked.push(`${method} ${pathname}`);
      return new Response(null, { status: 204 });
    });
    expect((await disconnect('netflix')).status).toBe(204);
    expect(asked).toEqual(['DELETE /me/connections/netflix']);
  });

  // PR #1017 answered every failure 502, so a deleted account stayed signed in
  it('passes AccountGone through as the sign-out', async () => {
    answerApiReads(['/me/connections/netflix'], () =>
      Response.json({ message: 'AccountGone' }, { status: 401 }),
    );
    const res = await disconnect('netflix');
    expect(res.status).toBe(401);
    expect(await res.json()).toEqual({ error: 'AccountGone' });
  });

  it('is a 404 for a service that isn’t one', async () => {
    expect((await disconnect('myspace')).status).toBe(404);
  });
});
