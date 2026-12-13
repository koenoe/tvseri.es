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

const disconnect = (query = '') =>
  DELETE(
    appRequest(`/me/connections/netflix${query}`, { method: 'DELETE' }),
    paramsOf({ service: 'netflix' }),
  );

/** The API's answer of the disconnect, and what was asked of it */
const answerDelete = (answer: (query: URLSearchParams) => Response) => {
  const asked: { method: string; query: string }[] = [];
  answerApiReads(['/me/connections/netflix'], ({ method, query }) => {
    asked.push({ method, query: query.toString() });
    return answer(query);
  });
  return asked;
};

describe('DELETE /api/app/me/connections/:service', () => {
  it('disconnects; the service stays in the member’s list', async () => {
    const asked = answerDelete(() => new Response(null, { status: 204 }));

    const res = await disconnect();

    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body).toEqual({ removedAt: null });
    expect(asked).toEqual([{ method: 'DELETE', query: '' }]);
    await expectContract('connections-disconnected', 'kept', body);
  });

  it('with ?remove=services it leaves the list too, and says where it was', async () => {
    const asked = answerDelete(() => Response.json({ removedAt: 2 }));

    const body = await (await disconnect('?remove=services')).json();

    expect(body).toEqual({ removedAt: 2 });
    expect(asked).toEqual([{ method: 'DELETE', query: 'remove=services' }]);
    await expectContract('connections-disconnected', 'removed', body);
  });

  it('fails when the API does', async () => {
    answerDelete(() =>
      Response.json({ message: 'Service Unavailable' }, { status: 503 }),
    );
    const res = await disconnect();
    expect(res.status).toBe(502);
    expect(await res.json()).toEqual({ error: 'Failed' });
  });

  it('404s a service it can’t disconnect, and 401s signed out', async () => {
    const res = await DELETE(
      appRequest('/me/connections/plex', { method: 'DELETE' }),
      paramsOf({ service: 'plex' }),
    );
    expect(res.status).toBe(404);
    expect(
      (
        await DELETE(
          appRequest('/me/connections/netflix', {
            method: 'DELETE',
            viewer: null,
          }),
          paramsOf({ service: 'netflix' }),
        )
      ).status,
    ).toBe(401);
  });
});
