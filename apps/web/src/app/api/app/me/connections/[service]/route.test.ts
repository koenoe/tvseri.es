import { beforeEach, describe, expect, it, vi } from 'vitest';

import {
  answerApiReads,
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

beforeEach(async () => {
  await useStubApi();
  authClient.verify.mockImplementation(verifyStubToken);
});

const { DELETE } = await import('./route');

const disconnect = (service: string, query = '') =>
  DELETE(
    appRequest(`/me/connections/${service}${query}`, { method: 'DELETE' }),
    paramsOf({ service }),
  );

describe('DELETE /api/app/me/connections/:service', () => {
  it('disconnects the service and says so, as the web’s toast', async () => {
    const asked: string[] = [];
    answerApiReads(
      ['/me/connections/netflix'],
      ({ method, pathname, query }) => {
        asked.push(`${method} ${pathname}${query.size ? `?${query}` : ''}`);
        return new Response(null, { status: 204 });
      },
    );
    const res = await disconnect('netflix');
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body).toEqual({
      removedAt: null,
      toast: { title: 'Netflix disconnected: nothing more syncs', undo: null },
    });
    expect(asked).toEqual(['DELETE /me/connections/netflix']);
    await expectContract('connections-disconnect', 'disconnected', body);
  });

  it('takes it out of Your services too, saying where it was, with Undo', async () => {
    const asked: string[] = [];
    answerApiReads(
      ['/me/connections/netflix'],
      ({ method, pathname, query }) => {
        asked.push(`${method} ${pathname}?${query}`);
        return Response.json({ removedAt: 2 });
      },
    );
    const body = await (await disconnect('netflix', '?remove=services')).json();
    expect(body).toEqual({
      removedAt: 2,
      toast: {
        title: 'Netflix disconnected and removed from Your services',
        undo: 'Undo',
      },
    });
    expect(asked).toEqual(['DELETE /me/connections/netflix?remove=services']);
    await expectContract('connections-disconnect', 'removed', body);
  });

  it('refuses a remove it doesn’t know, without calling the API', async () => {
    const asked: string[] = [];
    answerApiReads(['/me/connections/netflix'], ({ pathname }) => {
      asked.push(pathname);
      return new Response(null, { status: 204 });
    });
    expect((await disconnect('netflix', '?remove=everything')).status).toBe(
      400,
    );
    expect(asked).toEqual([]);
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
