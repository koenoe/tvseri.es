import { beforeEach, describe, expect, it, vi } from 'vitest';

import {
  answerApiReads,
  appRequest,
  failApiReads,
  useStubApi,
  verifyStubToken,
} from '../../_lib/testing/appCall';
import { expectContract } from '../../_lib/testing/contract';

const authClient = vi.hoisted(() => ({ verify: vi.fn() }));
vi.mock('@/auth/client', () => ({ getAuthClient: () => authClient }));
vi.mock('next/cache', () => ({
  cacheLife: () => undefined,
  cacheTag: () => undefined,
}));

const { GET } = await import('./route');

beforeEach(async () => {
  await useStubApi();
  authClient.verify.mockImplementation(verifyStubToken);
});

type Body = Readonly<{
  items: ReadonlyArray<Readonly<{ at: number; service: string }>>;
  nextCursor: string | null;
  services: ReadonlyArray<Readonly<{ id: string }>>;
}>;

describe('GET /api/app/me/brought-in', () => {
  it('lists what every service and Plex brought in, newest first, never a mark made here or an import', async () => {
    const res = await GET(appRequest('/me/brought-in'), undefined);
    expect(res.status).toBe(200);
    const body = (await res.json()) as Body;
    expect(body.items.length).toBeGreaterThan(0);
    const services = new Set(body.items.map(({ service }) => service));
    expect(services.has('netflix')).toBe(true);
    expect(services.has('plex')).toBe(true);
    const at = body.items.map((item) => item.at);
    expect(at).toEqual([...at].sort((a, b) => b - a));
    // each row's service is named once, for its bar and its name
    expect(body.services.map(({ id }) => id).sort()).toEqual(
      [...services].sort(),
    );
    await expectContract('brought-in', 'page', body);
  });

  it('reads on from the cursor it was given', async () => {
    const reads: Array<URLSearchParams> = [];
    answerApiReads([/^\/user\/[^/]+\/watched$/], ({ query }) => {
      reads.push(query);
      return Response.json({ items: [], nextCursor: null });
    });
    const body = (await (
      await GET(appRequest('/me/brought-in?cursor=abc'), undefined)
    ).json()) as Body;
    expect(reads[0]?.get('from')).toBe('services');
    expect(reads[0]?.get('cursor')).toBe('abc');
    expect(body).toMatchObject({ items: [], nextCursor: null, services: [] });
    await expectContract('brought-in', 'empty', body);
  });

  it('answers 401 without a viewer', async () => {
    const res = await GET(
      appRequest('/me/brought-in', { viewer: null }),
      undefined,
    );
    expect(res.status).toBe(401);
  });

  it('fails when History can’t be read', async () => {
    failApiReads(/^\/user\/[^/]+\/watched$/);
    const res = await GET(appRequest('/me/brought-in'), undefined);
    expect(res.status).toBeGreaterThanOrEqual(500);
  });
});
