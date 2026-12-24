import type { LibrarySummary } from '@tvseri.es/schemas';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { apiFetch } from '@/lib/api/client';
import { VIEWERS } from '../../../../../../../e2e/stub-api/fixtures/show/store.ts';
import { stubToken } from '../../../../../../../e2e/stub-api/inProcess.ts';
import {
  accountGone,
  answerApiReads,
  appRequest,
  useStubApi,
  verifyStubToken,
} from '../../../_lib/testing/appCall';
import { expectContract } from '../../../_lib/testing/contract';

const authClient = vi.hoisted(() => ({ verify: vi.fn() }));
vi.mock('@/auth/client', () => ({ getAuthClient: () => authClient }));
vi.mock('next/cache', () => ({
  cacheLife: () => undefined,
  cacheTag: () => undefined,
  revalidateTag: () => undefined,
}));

const { POST } = await import('./route');

beforeEach(async () => {
  await useStubApi();
  authClient.verify.mockImplementation(verifyStubToken);
});

describe('POST /api/app/me/library/bulk', () => {
  it('applies a bulk library action and says how many it changed', async () => {
    const { SHOWS } = await import(
      '../../../../../../../e2e/stub-api/fixtures/user-profile/shows.ts'
    );
    const res = await POST(
      appRequest('/me/library/bulk', {
        body: JSON.stringify({
          action: 'favourites-add',
          seriesIds: [SHOWS.pitt.id],
        }),
        method: 'POST',
      }),
      undefined,
    );
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.updatedCount).toBe(1);
    await expectContract('profile-bulk', 'favourites-add', body);
  });

  it('undoes a stop with unstop, as the web’s bulk Undo does', async () => {
    const { SHOWS } = await import(
      '../../../../../../../e2e/stub-api/fixtures/user-profile/shows.ts'
    );
    const bulk = async (action: string) => {
      const res = await POST(
        appRequest('/me/library/bulk', {
          body: JSON.stringify({ action, seriesIds: [SHOWS.pitt.id] }),
          method: 'POST',
        }),
        undefined,
      );
      expect(res.status).toBe(200);
      expect((await res.json()).updatedCount).toBe(1);
      const { counts } = await apiFetch<LibrarySummary>('/user/:id/library', {
        accessToken: stubToken(VIEWERS.alex.id),
        params: { id: VIEWERS.alex.id },
      });
      return counts.stopped;
    };
    const stopped = await bulk('stop');
    expect(await bulk('unstop')).toBe(stopped - 1);
  });

  it('re-adds with each series’ original date, as the web’s bulk Undo does', async () => {
    const { SHOWS } = await import(
      '../../../../../../../e2e/stub-api/fixtures/user-profile/shows.ts'
    );
    const addedAt = Date.UTC(2025, 2, 14);
    const res = await POST(
      appRequest('/me/library/bulk', {
        body: JSON.stringify({
          action: 'watchlist-add',
          addedAt: { [SHOWS.pitt.id]: addedAt },
          seriesIds: [SHOWS.pitt.id],
        }),
        method: 'POST',
      }),
      undefined,
    );
    expect(res.status).toBe(200);
    expect((await res.json()).failed).toEqual([]);
    const adds = vi
      .mocked(fetch)
      .mock.calls.filter(
        ([url, init]) =>
          String(url).endsWith('/list/watchlist') && init?.method === 'POST',
      );
    expect(adds).toHaveLength(1);
    expect(JSON.parse(String(adds[0]?.[1]?.body))).toMatchObject({
      createdAt: addedAt,
      id: SHOWS.pitt.id,
    });
  });

  it('says which series failed, so the app offers Try again for those', async () => {
    const { SHOWS } = await import(
      '../../../../../../../e2e/stub-api/fixtures/user-profile/shows.ts'
    );
    const unknown = 999_999_991;
    const res = await POST(
      appRequest('/me/library/bulk', {
        body: JSON.stringify({
          action: 'watchlist-add',
          seriesIds: [SHOWS.pitt.id, unknown],
        }),
        method: 'POST',
      }),
      undefined,
    );
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.updatedCount).toBe(1);
    expect(body.failed).toEqual([unknown]);
  });

  it.each([
    ['a date for a series it isn’t sent', { 7: 1 }],
    ['a negative date', { SELF: -1 }],
    ['a fractional date', { SELF: 1.5 }],
    ['a key that isn’t an id', { abc: 1 }],
  ])('400s %s', async (_case, dates) => {
    const addedAt = Object.fromEntries(
      Object.entries(dates).map(([key, value]) => [
        key === 'SELF' ? '1' : key,
        value,
      ]),
    );
    const res = await POST(
      appRequest('/me/library/bulk', {
        body: JSON.stringify({
          action: 'watchlist-add',
          addedAt,
          seriesIds: [1],
        }),
        method: 'POST',
      }),
      undefined,
    );
    expect(res.status).toBe(400);
  });

  it.each([
    [
      'more than the web’s 50 at once',
      Array.from({ length: 51 }, (_, i) => i + 1),
    ],
    ['a negative id', [-1]],
    ['a zero id', [0]],
    ['a fractional id', [1.5]],
  ])('400s %s, as the web’s bulk command does', async (_case, seriesIds) => {
    const res = await POST(
      appRequest('/me/library/bulk', {
        body: JSON.stringify({ action: 'stop', seriesIds }),
        method: 'POST',
      }),
      undefined,
    );
    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ error: 'InvalidRequest' });
  });

  it('takes 50 at once', async () => {
    const { SHOWS } = await import(
      '../../../../../../../e2e/stub-api/fixtures/user-profile/shows.ts'
    );
    const seriesIds = Array.from({ length: 50 }, () => SHOWS.pitt.id);
    const res = await POST(
      appRequest('/me/library/bulk', {
        body: JSON.stringify({ action: 'stop', seriesIds }),
        method: 'POST',
      }),
      undefined,
    );
    expect(res.status).toBe(200);
  });

  it('is the sign-out for a gone account, when nothing was saved', async () => {
    answerApiReads([/\/prefs$/], accountGone);
    const res = await POST(
      appRequest('/me/library/bulk', {
        body: JSON.stringify({ action: 'stop', seriesIds: [1, 2] }),
        method: 'POST',
      }),
      undefined,
    );
    expect(res.status).toBe(401);
    expect(await res.json()).toEqual({ error: 'AccountGone' });
  });

  it('400s invalid payloads and 401s signed out', async () => {
    expect(
      (
        await POST(
          appRequest('/me/library/bulk', {
            body: '{"action":"nope"}',
            method: 'POST',
          }),
          undefined,
        )
      ).status,
    ).toBe(400);
    expect(
      (
        await POST(
          appRequest('/me/library/bulk', {
            body: JSON.stringify({ action: 'stop', seriesIds: [1] }),
            method: 'POST',
            viewer: null,
          }),
          undefined,
        )
      ).status,
    ).toBe(401);
  });
});
