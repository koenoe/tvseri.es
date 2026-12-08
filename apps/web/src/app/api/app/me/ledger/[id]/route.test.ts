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
vi.mock('next/cache', () => ({
  cacheLife: () => undefined,
  cacheTag: () => undefined,
}));

const { GET } = await import('./route');

beforeEach(async () => {
  await useStubApi();
  authClient.verify.mockImplementation(verifyStubToken);
});

describe('GET /api/app/me/ledger/[id]', () => {
  it('returns the ledger holes for one show', async () => {
    const { SHOWS } = await import(
      '../../../../../../../e2e/stub-api/fixtures/user-profile/shows.ts'
    );
    const id = String(SHOWS.midsomer.id);
    const res = await GET(appRequest(`/me/ledger/${id}`), paramsOf({ id }));
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.seriesId).toBe(SHOWS.midsomer.id);
    await expectContract('profile-ledger', 'show', body);
  });

  it('401s signed out and 404s unknown show', async () => {
    expect(
      (
        await GET(
          appRequest('/me/ledger/99999999'),
          paramsOf({ id: '99999999' }),
        )
      ).status,
    ).toBe(404);
    expect(
      (
        await GET(
          appRequest('/me/ledger/1', { viewer: null }),
          paramsOf({ id: '1' }),
        )
      ).status,
    ).toBe(401);
  });
});
