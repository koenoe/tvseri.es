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

describe('GET /api/app/u/[username]/library', () => {
  it('returns the owner watching shelf with counts', async () => {
    const res = await GET(
      appRequest('/u/alex/library?shelf=watching'),
      paramsOf({ username: 'alex' }),
    );
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.isOwner).toBe(true);
    expect(body.shelf).toBe('watching');
    await expectContract('profile-library', 'owner', body);
  });

  it('returns a visitor library shelf with relations', async () => {
    const res = await GET(
      appRequest('/u/juno/library'),
      paramsOf({ username: 'juno' }),
    );
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.isOwner).toBe(false);
    expect(body.shelf).toBe('favourites');
    await expectContract('profile-library', 'visitor', body);
  });

  it('returns empty owner shelf with suggestions', async () => {
    const { PEOPLE } = await import(
      '../../../../../../../e2e/stub-api/fixtures/user-profile/people.ts'
    );
    const res = await GET(
      appRequest('/u/nina/library?shelf=watchlist', {
        viewer: PEOPLE.nina.user.id,
      }),
      paramsOf({ username: 'nina' }),
    );
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.empty).not.toBeNull();
    await expectContract('profile-library', 'empty', body);
  });

  it('returns 401 signed out and 404 on unknown shelf or user', async () => {
    expect(
      (
        await GET(
          appRequest('/u/alex/library', { viewer: null }),
          paramsOf({ username: 'alex' }),
        )
      ).status,
    ).toBe(401);
    expect(
      (
        await GET(
          appRequest('/u/alex/library?shelf=nope'),
          paramsOf({ username: 'alex' }),
        )
      ).status,
    ).toBe(404);
    expect(
      (
        await GET(
          appRequest('/u/missing-person/library'),
          paramsOf({ username: 'missing-person' }),
        )
      ).status,
    ).toBe(404);
  });
});
