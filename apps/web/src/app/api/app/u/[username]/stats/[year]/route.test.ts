import type {
  AppProfileStats,
  StatsSummary,
  StatsYears,
} from '@tvseri.es/schemas';
import { describe, expect, it } from 'vitest';

import {
  answerApiReads,
  appRequest,
  changeApiAnswer,
  failApiReads,
  paramsOf,
} from '../../../../_lib/testing/appCall';
import { expectContract } from '../../../../_lib/testing/contract';
import '../../../../_lib/testing/stubbedDoor';

const { GET } = await import('./route');

/** The sections that are null only when their read failed */
const SECTIONS = [
  'countries',
  'everyDay',
  'finished',
  'firstAndLast',
  'genres',
  'glance',
  'popularUnwatched',
  'services',
  'shows',
  'when',
] as const;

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

  describe('a section whose read failed', () => {
    const statsWithout = async (
      ...paths: ReadonlyArray<string | RegExp>
    ): Promise<AppProfileStats> => {
      failApiReads(...paths);
      const res = await GET(
        appRequest('/u/lena/stats/2025', { viewer: null }),
        paramsOf({ username: 'lena', year: '2025' }),
      );
      expect(res.status).toBe(200);
      return res.json();
    };

    it.each([
      ['countries', /\/stats\/2025\/countries$/],
      ['everyDay', /\/stats\/2025\/daily$/],
      ['finished', /\/stats\/2025\/finished$/],
      ['firstAndLast', /\/stats\/2025\/spotlight$/],
      ['genres', /\/stats\/2025\/genres$/],
      ['glance', /\/stats\/2025\/weekly$/],
      ['glance', /\/stats\/2025\/favorites-count$/],
      ['popularUnwatched', /\/stats\/2025\/watched-series$/],
      ['popularUnwatched', '/popular/2025'],
      ['services', /\/stats\/2025\/providers$/],
      ['shows', /\/stats\/2025\/shows$/],
      ['when', /\/stats\/2025\/when$/],
    ] as const)('is null, never empty: %s (%s)', async (section, path) => {
      const body = await statsWithout(path);
      expect(body[section]).toBeNull();
      expect(body.degraded).toBe(true);
      const failed = SECTIONS.filter((name) => body[name] === null);
      expect(failed).toEqual([section]);
    });

    it('leaves the others as they are, the sentence without its part', async () => {
      const body = await statsWithout(
        /\/stats\/2025\/(genres|providers|daily)$/,
      );
      expect(body.glance?.sentence).toMatch(/^615 episodes of 71 series, /);
      expect(body.glance?.streakBracket).toBeNull();
      await expectContract('profile-stats', 'outage', body);
    });
  });

  it('gives a popular series its genre and length, as the web does', async () => {
    const body: AppProfileStats = await (
      await GET(
        appRequest('/u/lena/stats/2025', { viewer: null }),
        paramsOf({ username: 'lena', year: '2025' }),
      )
    ).json();
    expect(body.degraded).toBe(false);
    expect(body.popularUnwatched?.[0]?.meta).toMatch(/ · \d+ episodes$/);
  });

  it('leaves out backdated years before 2000, whose reads the API refuses with a 400', async () => {
    answerApiReads([/\/stats\/1999\//], () =>
      Response.json({ message: 'Invalid year' }, { status: 400 }),
    );
    changeApiAnswer(/\/stats\/years$/, (body) => {
      const { years, ...rest } = body as StatsYears;
      const months = Array.from({ length: 12 }, () => ({
        episodes: 1,
        minutes: 40,
      }));
      return {
        ...rest,
        years: [...years, { episodes: 12, months, year: 1999 }],
      };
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
