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

  it('says each month’s time beside its count, as the website does', async () => {
    const body = await (
      await GET(appRequest('/u/alex/history'), paramsOf({ username: 'alex' }))
    ).json();
    expect(body.months[0].summary).toMatch(/^\d+ episodes? · (\d+h )?\d+m$/);
  });

  describe('an older page', () => {
    const older = async () => {
      answerApiReads([/\/watched$/], ({ query }) =>
        Response.json({
          items: [
            {
              episodeNumber: 1,
              runtime: 50,
              seasonNumber: 1,
              seriesId: 1396,
              slug: 'breaking-bad',
              title: 'Breaking Bad',
              userId: 'u',
              watchedAt: Date.parse('2026-10-20T20:00:00Z'),
            },
          ],
          nextCursor: query.get('cursor') === 'c1' ? 'c2' : 'newest',
        }),
      );
      const res = await GET(
        appRequest('/u/alex/history?cursor=c1&month=2026-10'),
        paramsOf({ username: 'alex' }),
      );
      return (await res.json()) as {
        months: { key: string; summary: string }[];
        nextCursor: string | null;
      };
    };

    it('is that page alone: the newest is not read again', async () => {
      const { months, nextCursor } = await older();
      expect(nextCursor).toBe('c2');
      expect(months.map(({ key }) => key)).toEqual(['2026-10']);
      expect(months[0]?.summary).toContain(' · ');
      const pages = vi
        .mocked(fetch)
        .mock.calls.map(([input]) => new URL(String(input)))
        .filter(({ pathname }) => pathname.endsWith('/watched'));
      expect(
        pages.map(({ searchParams }) => searchParams.get('cursor')),
      ).toEqual(['c1']);
    });
  });

  it('names where each row came from', async () => {
    const body = await (
      await GET(appRequest('/u/alex/history'), paramsOf({ username: 'alex' }))
    ).json();
    const rows = body.months.flatMap((month: { days: { rows: unknown[] }[] }) =>
      month.days.flatMap((day) => day.rows),
    ) as ReadonlyArray<{ source: { label: string } | null; title: string }>;
    const sourceOf = (title: string) =>
      rows.find((row) => row.title === title)?.source?.label;
    expect(sourceOf('Dexter: Resurrection')).toBe('Netflix sync');
    expect(sourceOf('Midsomer Murders')).toBe('Imported CSV');
    expect(sourceOf('The Rings of Power')).toBe('Plex');
  });

  it('gives each row and line its minutes beside the words, for a day’s total', async () => {
    const body = await (
      await GET(appRequest('/u/alex/history'), paramsOf({ username: 'alex' }))
    ).json();
    const rows = body.months.flatMap((month: { days: { rows: unknown[] }[] }) =>
      month.days.flatMap((day) => day.rows),
    ) as ReadonlyArray<{
      episodes: ReadonlyArray<{ runtimeMinutes: number; runtimeText: string }>;
      runtimeMinutes: number;
      runtimeText: string;
    }>;
    // Black Doves, three episodes of 50 minutes on one day
    const row = rows.find((each) => each.episodes.length > 1);
    expect(row).toMatchObject({ runtimeMinutes: 150, runtimeText: '2h 30m' });
    expect(row?.episodes[0]).toMatchObject({
      runtimeMinutes: 50,
      runtimeText: '50m',
    });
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
