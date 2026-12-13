import { beforeEach, describe, expect, it, vi } from 'vitest';

import {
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

const keep = (service: string, at: unknown) =>
  POST(
    appRequest(`/me/connections/${service}/keep`, {
      body: JSON.stringify({ at }),
      method: 'POST',
    }),
    paramsOf({ service }),
  );

describe('POST /api/app/me/connections/:service/keep', () => {
  it('puts the service back in the list where it left, and answers the list the API kept', async () => {
    // The stub member's list: Netflix, Disney+, Apple TV, Paramount+. Read
    // by the service each one connects as: the stub keeps TMDB's own names
    const res = await keep('bbc', 2);

    expect(res.status).toBe(200);
    const body = await res.json();
    const ids = body.services.map(
      ({ connection }: { connection: string | null }) => connection,
    );
    expect(ids).toEqual(['netflix', 'disney', 'bbc', 'appletv', 'paramount']);
    // As a save of the list answers: each one for Where to watch, none counted past
    expect(body.watchesOn.map(({ logo }: { logo: string }) => logo)).toEqual(
      body.services.map(({ logo }: { logo: string }) => logo),
    );
    expect(body.watchesOnExtra).toBe(0);
    await expectContract('profile-watch-providers', 'kept', body);
  });

  it('a place past the end lands at the end, and a service already in is left alone', async () => {
    const services = async (at: unknown) =>
      (await (await keep('prime', at)).json()).services.map(
        ({ connection }: { connection: string | null }) => connection,
      );

    // Five after the first test, then Prime Video at its end
    expect((await services(99)).at(-1)).toBe('prime');

    // The stub now holds it: asking again saves nothing new
    const again = await services(0);
    expect(again).toHaveLength(6);
    expect(again.at(-1)).toBe('prime');
  });

  it('refuses what it can’t read', async () => {
    expect((await keep('netflix', -1)).status).toBe(400);
    expect((await keep('netflix', 1.5)).status).toBe(400);
    expect((await keep('plex', 0)).status).toBe(400);
    expect((await keep('netflix', null)).status).toBe(400);
  });

  it('401s signed out', async () => {
    const res = await POST(
      appRequest('/me/connections/bbc/keep', {
        body: '{"at":0}',
        method: 'POST',
        viewer: null,
      }),
      paramsOf({ service: 'bbc' }),
    );
    expect(res.status).toBe(401);
  });
});
