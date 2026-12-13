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

const sync = (body: unknown) =>
  POST(
    appRequest('/me/connections/netflix/sync', {
      body: JSON.stringify(body),
      method: 'POST',
    }),
    paramsOf({ service: 'netflix' }),
  );

describe('POST /api/app/me/connections/:service/sync', () => {
  it('starts a sync, with the first sync’s How far back', async () => {
    const since = Date.now() - 90 * 86_400_000;
    const asked: unknown[] = [];
    answerApiReads(['/me/connections/netflix/sync'], ({ body }) => {
      asked.push(body);
      return Response.json(
        { state: 'queued' },
        { headers: { 'Cache-Control': 'no-store' }, status: 202 },
      );
    });

    const res = await sync({ since });

    expect(res.status).toBe(200);
    expect(res.headers.get('cache-control')).toBe('private, no-store');
    expect(asked).toEqual([{ since }]);
    const body = await res.json();
    expect(body).toEqual({ state: 'queued' });
    await expectContract('connections-sync', 'queued', body);
  });

  it('a run already going is what was asked for', async () => {
    answerApiReads(['/me/connections/netflix/sync'], () =>
      Response.json({ message: 'A sync is already running' }, { status: 409 }),
    );

    const res = await sync({ since: null });
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body).toEqual({ state: 'running' });
    await expectContract('connections-sync', 'running', body);
  });

  it('who may is the API’s call: its refusal is a failed request', async () => {
    answerApiReads(['/me/connections/netflix/sync'], () =>
      Response.json({ message: 'Syncs run every night' }, { status: 403 }),
    );
    const res = await sync({ since: null });
    expect(res.status).toBe(502);
    expect(await res.json()).toEqual({ error: 'Failed' });
  });

  it('refuses what it can’t read', async () => {
    expect((await sync({ since: 'yesterday' })).status).toBe(400);
    expect((await sync(null)).status).toBe(400);
    expect(
      (
        await POST(
          appRequest('/me/connections/plex/sync', {
            body: '{"since":null}',
            method: 'POST',
          }),
          paramsOf({ service: 'plex' }),
        )
      ).status,
    ).toBe(404);
  });

  it('401s signed out', async () => {
    const res = await POST(
      appRequest('/me/connections/netflix/sync', {
        body: '{"since":null}',
        method: 'POST',
        viewer: null,
      }),
      paramsOf({ service: 'netflix' }),
    );
    expect(res.status).toBe(401);
  });
});
