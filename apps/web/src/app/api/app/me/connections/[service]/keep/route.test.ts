import { beforeEach, describe, expect, it, vi } from 'vitest';

import {
  answerApiReads,
  appRequest,
  paramsOf,
  useStubApi,
  verifyStubToken,
} from '../../../../_lib/testing/appCall';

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

const keep = (service: string, body: unknown) =>
  POST(
    appRequest(`/me/connections/${service}/keep`, {
      body: JSON.stringify(body),
      method: 'POST',
    }),
    paramsOf({ service }),
  );

const user = (providers: ReadonlyArray<readonly [number, string]>) => ({
  createdAt: '2025-01-01T00:00:00.000Z',
  id: 'U1',
  role: 'user',
  username: 'alex',
  version: 1,
  watchProviders: providers.map(([id, name]) => ({
    id,
    logo: '',
    logoPath: '',
    name,
  })),
});

/** The member's list as the API holds it, and every list saved */
const answerList = (
  providers: ReadonlyArray<readonly [number, string]>,
  me: () => Response = () => Response.json(user(providers)),
) => {
  const saved: unknown[] = [];
  answerApiReads(
    ['/me', '/me/watch-providers'],
    ({ body, method, pathname }) => {
      if (pathname === '/me') {
        return me();
      }
      saved.push((body as { watchProviders: unknown }).watchProviders);
      expect(method).toBe('PUT');
      return Response.json(user([]));
    },
  );
  return saved;
};

describe('POST /api/app/me/connections/:service/keep', () => {
  it('puts the service back in Your services where it was: Undo of also-remove', async () => {
    const saved = answerList([
      [103, 'Channel 4'],
      [41, 'ITVX'],
    ]);
    const res = await keep('netflix', { at: 1 });
    expect(res.status).toBe(204);
    expect(saved).toEqual([[{ id: 103 }, { id: 8 }, { id: 41 }]]);
  });

  it('changes nothing when it is already there', async () => {
    const saved = answerList([[8, 'Netflix']]);
    expect((await keep('netflix', { at: 0 })).status).toBe(204);
    expect(saved).toEqual([]);
  });

  it('passes AccountGone through as the sign-out', async () => {
    answerList([], () =>
      Response.json({ message: 'AccountGone' }, { status: 401 }),
    );
    const res = await keep('netflix', { at: 0 });
    expect(res.status).toBe(401);
    expect(await res.json()).toEqual({ error: 'AccountGone' });
  });

  it('refuses a place that isn’t one, or a service it can’t connect, without calling the API', async () => {
    const saved = answerList([]);
    expect((await keep('netflix', { at: -1 })).status).toBe(400);
    expect((await keep('netflix', {})).status).toBe(400);
    expect((await keep('hulu', { at: 0 })).status).toBe(404);
    expect(saved).toEqual([]);
  });
});
