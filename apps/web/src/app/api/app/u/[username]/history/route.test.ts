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

describe('GET /api/app/u/[username]/history', () => {
  it('returns the owner grouped history with Came from and Jump to', async () => {
    const res = await GET(
      appRequest('/u/alex/history'),
      paramsOf({ username: 'alex' }),
    );
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.isOwner).toBe(true);
    await expectContract('profile-history', 'owner', body);
  });

  it('names where each row came from by its source id, as Came from does', async () => {
    const body = await (
      await GET(appRequest('/u/alex/history'), paramsOf({ username: 'alex' }))
    ).json();
    const rows = body.months.flatMap((month: { days: { rows: unknown[] }[] }) =>
      month.days.flatMap((day) => day.rows),
    ) as ReadonlyArray<{ source: { id: string } | null; title: string }>;
    const sourceOf = (title: string) =>
      rows.find((row) => row.title === title)?.source?.id;
    expect(sourceOf('Dexter: Resurrection')).toBe('netflix-sync');
    expect(sourceOf('Midsomer Murders')).toBe('csv');
    expect(sourceOf('The Rings of Power')).toBe('plex');
  });

  it('returns a visitor history with New to you markers', async () => {
    const res = await GET(
      appRequest('/u/juno/history'),
      paramsOf({ username: 'juno' }),
    );
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.isOwner).toBe(false);
    await expectContract('profile-history', 'visitor', body);
  });

  it('requires sign-in and 404s unknown user', async () => {
    expect(
      (
        await GET(
          appRequest('/u/alex/history', { viewer: null }),
          paramsOf({ username: 'alex' }),
        )
      ).status,
    ).toBe(401);
    expect(
      (
        await GET(
          appRequest('/u/unknown-person/history'),
          paramsOf({ username: 'unknown-person' }),
        )
      ).status,
    ).toBe(404);
  });
});
