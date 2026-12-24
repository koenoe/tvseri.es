import type { StatsSummary } from '@tvseri.es/schemas';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import {
  appRequest,
  changeApiAnswer,
  failApiReads,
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

const { GET } = await import('./route');

beforeEach(async () => {
  await useStubApi();
  authClient.verify.mockImplementation(verifyStubToken);
});

describe('GET /api/app/u/[username]/stats/[year]', () => {
  it('answers publicly signed out for a finished year', async () => {
    const res = await GET(
      appRequest('/u/lena/stats/2025', { viewer: null }),
      paramsOf({ username: 'lena', year: '2025' }),
    );
    expect(res.status).toBe(200);
    expect(res.headers.get('vary')).toBe('x-client-platform, x-client-version');
    expect(res.headers.get('cache-control')).toBe(
      // a day stale at most: nothing purges it when the account goes
      'public, s-maxage=86400, stale-while-revalidate=86400',
    );
    const body = await res.json();
    expect(body.year).toBe(2025);
    expect(body.isCurrentYear).toBe(false);
    await expectContract('profile-stats', 'year', body);
  });

  it('ranks the year’s shows by hours and words where each sits, as the web’s timeline does', async () => {
    const body = await (
      await GET(
        appRequest('/u/lena/stats/2025', { viewer: null }),
        paramsOf({ username: 'lena', year: '2025' }),
      )
    ).json();
    const row = (title: string) =>
      body.shows.items.find((item: { title: string }) => item.title === title);
    // 0 = most hours: the Traitors (36h), Billions, Barry, The Pitt
    expect(
      ['The Traitors', 'Billions', 'Barry', 'The Pitt'].map(
        (title) => row(title).rank,
      ),
    ).toEqual([0, 1, 2, 3]);
    // weeks 0 to 6 of 2025 run from January into February
    expect(row('The Traitors').months).toBe('Jan – Feb');
    expect(row('Fargo').months).toBe('Feb – Mar');
    expect(
      body.shows.items
        .map((item: { rank: number }) => item.rank)
        .sort((a: number, b: number) => a - b),
    ).toEqual([...Array(body.shows.items.length).keys()]);
  });

  describe('a streak that beats the year before', () => {
    const streakOf = (year: number, days: number, before: number) =>
      changeApiAnswer(new RegExp(`/stats/${year}/summary$`), (body) => {
        const summary = body as StatsSummary;
        return {
          current: { ...summary.current, longestStreak: days },
          previous: { ...summary.previous, longestStreak: before },
        };
      });
    const sentence = async () => {
      const res = await GET(
        appRequest('/u/lena/stats/2025', { viewer: null }),
        paramsOf({ username: 'lena', year: '2025' }),
      );
      return {
        life: res.headers.get('cache-control'),
        text: (await res.json()).glance.sentence,
      };
    };

    it('is the longest yet only when no other year’s was longer', async () => {
      streakOf(2025, 42, 10);
      streakOf(2024, 90, 0);
      expect((await sentence()).text).toContain('a 42-day streak.');
      streakOf(2024, 10, 0);
      streakOf(2026, 10, 42);
      expect((await sentence()).text).toContain(
        'a 42-day streak, the longest yet.',
      );
    });

    it('is kept only briefly while another year’s can’t be read', async () => {
      failApiReads(/\/stats\/2024\/summary$/);
      expect((await sentence()).life).toBe(
        'public, s-maxage=30, stale-while-revalidate=86400',
      );
    });
  });

  it('answers for the current year with shorter CDN cache', async () => {
    const res = await GET(
      appRequest('/u/lena/stats/2026', { viewer: null }),
      paramsOf({ username: 'lena', year: '2026' }),
    );
    expect(res.status).toBe(200);
    expect(res.headers.get('cache-control')).toBe(
      'public, s-maxage=300, stale-while-revalidate=86400',
    );
    const body = await res.json();
    expect(body.isCurrentYear).toBe(true);
    await expectContract('profile-stats', 'current', body);
  });

  it.each([
    ['a section', /\/stats\/2025\/genres$/],
    ['the years', /\/stats\/years$/],
    ['another year’s weeks', /\/stats\/2024\/weekly$/],
    ['a series’ art', /^\/series\/\d+$/],
  ])(
    'keeps the answer only for the outage life when %s can’t be read',
    async (_read, failing) => {
      failApiReads(failing);
      const res = await GET(
        appRequest('/u/lena/stats/2025', { viewer: null }),
        paramsOf({ username: 'lena', year: '2025' }),
      );
      expect(res.status).toBe(200);
      expect(res.headers.get('cache-control')).toBe(
        'public, s-maxage=30, stale-while-revalidate=86400',
      );
    },
  );

  it('leaves out backdated years before 2000, whose reads the API refuses with a 400', async () => {
    const stub = vi.mocked(fetch).getMockImplementation();
    vi.mocked(fetch).mockImplementation(async (input, init) => {
      const { pathname } = new URL(String(input));
      if (/\/stats\/1999\//.test(pathname)) {
        return Response.json({ message: 'Invalid year' }, { status: 400 });
      }
      const res = await (stub?.(input, init) ??
        Promise.reject(new Error('no stub')));
      if (!pathname.endsWith('/stats/years')) {
        return res;
      }
      const years = await res.json();
      return Response.json({
        ...years,
        years: [
          ...years.years,
          {
            episodes: 12,
            months: Array.from({ length: 12 }, () => ({
              episodes: 1,
              minutes: 40,
            })),
            year: 1999,
          },
        ],
      });
    });
    const res = await GET(
      appRequest('/u/lena/stats/2025', { viewer: null }),
      paramsOf({ username: 'lena', year: '2025' }),
    );
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.years.map(({ year }: { year: number }) => year)).toEqual([
      2026, 2025, 2024,
    ]);
  });

  it('marks counts that did not load as failed, and no Day zero from them', async () => {
    failApiReads(/^\/user\/[^/]+\/followers\/count$/);
    const res = await GET(
      appRequest('/u/lena/stats/2025', { viewer: null }),
      paramsOf({ username: 'lena', year: '2025' }),
    );
    expect(res.status).toBe(200);
    const { identity } = await res.json();
    expect(identity.countsFailed).toBe(true);
    expect(identity.episodesCount).toBe(0);
    expect(identity.isDayZero).toBe(false);
  });

  it('404s unknown username or invalid year', async () => {
    expect(
      (
        await GET(
          appRequest('/u/lena/stats/1999', { viewer: null }),
          paramsOf({ username: 'lena', year: '1999' }),
        )
      ).status,
    ).toBe(404);
    expect(
      (
        await GET(
          appRequest('/u/no-such-user/stats/2025', { viewer: null }),
          paramsOf({ username: 'no-such-user', year: '2025' }),
        )
      ).status,
    ).toBe(404);
  });
});
