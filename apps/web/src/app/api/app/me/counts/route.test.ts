import { beforeEach, describe, expect, it, vi } from 'vitest';

import {
  appRequest,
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

const read = () => GET(appRequest('/me/counts'), undefined);

/** One of the API's reads fails; the rest answer as the stub does */
const failing = (pathname: RegExp) => {
  const stub = vi.mocked(fetch).getMockImplementation();
  vi.mocked(fetch).mockImplementation((input, init) =>
    pathname.test(new URL(String(input)).pathname)
      ? Promise.resolve(Response.json({}, { status: 503 }))
      : (stub?.(input, init) ?? Promise.reject(new Error('no stub'))),
  );
};

describe('GET /api/app/me/counts', () => {
  it('answers the numbers the web’s Settings shows: episodes, watched series, hours and the first year', async () => {
    const res = await read();
    expect(res.status).toBe(200);
    expect(res.headers.get('cache-control')).toBe('private, no-cache');
    const body = await res.json();
    expect(body).toEqual({
      episodes: 5341,
      firstMarkYear: 2023,
      hours: 2640,
      series: 227,
    });
    await expectContract('settings-counts', 'member', body);
  });

  it('leaves out only the number whose read failed', async () => {
    failing(/\/watched\/runtime$/);
    const body = await (await read()).json();
    expect(body).toEqual({
      episodes: 5341,
      firstMarkYear: 2023,
      hours: null,
      series: 227,
    });
    await expectContract('settings-counts', 'runtime-failed', body);
  });

  it('has no watched series when one of its three lists failed: a part would undercount', async () => {
    failing(/\/list\/up_to_date\/count$/);
    const body = await (await read()).json();
    expect(body.series).toBeNull();
    expect(body.episodes).toBe(5341);
  });

  it('401s signed out', async () => {
    expect(
      (await GET(appRequest('/me/counts', { viewer: null }), undefined)).status,
    ).toBe(401);
  });
});
