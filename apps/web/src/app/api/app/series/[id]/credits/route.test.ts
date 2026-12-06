import { beforeEach, describe, expect, it, vi } from 'vitest';

import {
  appRequest,
  paramsOf,
  useStubApi,
  verifyStubToken,
} from '../../../_lib/testing/appCall';
import { expectContract } from '../../../_lib/testing/contract';

const authClient = vi.hoisted(() => ({ verify: vi.fn() }));
vi.mock('@/auth/client', () => ({ getAuthClient: () => authClient }));
// The cached reads (`'use cache'`) run uncached here, against the stub API
vi.mock('next/cache', () => ({
  cacheLife: () => undefined,
  cacheTag: () => undefined,
}));

const { GET } = await import('./route');

const get = (id: string) =>
  GET(appRequest(`/series/${id}/credits`), paramsOf({ id }));

beforeEach(async () => {
  await useStubApi();
  authClient.verify.mockImplementation(verifyStubToken);
});

describe('GET /api/app/series/:id/credits', () => {
  it('answers the cast, then the crew in IMDb’s sections, the creators first', async () => {
    const res = await get('136315');
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.cast[0]).toEqual({
      id: 206905,
      image: 'https://assets.test/img/ep_p_white.jpg',
      name: 'Jeremy Allen White',
      role: 'Carmen ‘Carmy’ Berzatto',
    });
    expect(body.crew[0]).toEqual({
      people: [
        {
          id: 298401,
          image: expect.any(String),
          name: 'Christopher Storer',
          role: 'Creator',
        },
      ],
      title: 'Created by',
    });
    expect(body.count).toBe('25 people');
    await expectContract('credits', 'the-bear', body);
  });

  it('is a failed read when the credits can’t be read', async () => {
    const real = vi.mocked(fetch).getMockImplementation();
    vi.mocked(fetch).mockImplementation((input, init) =>
      String(input).includes('/credits')
        ? Promise.resolve(Response.json({}, { status: 503 }))
        : (real?.(input, init) ?? Promise.reject(new Error('no stub'))),
    );
    const res = await get('136315');
    expect(res.status).toBe(502);
  });

  it('is 404 for an id that can’t be a series', async () => {
    expect((await get('x')).status).toBe(404);
  });
});
