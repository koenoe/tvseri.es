import type { TvSeries } from '@tvseri.es/schemas';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { apiFetch } from '@/lib/api/client';
import {
  answerApiReads,
  appRequest,
  changeApiAnswer,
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

  it('asks “Seen any of these?” with well-known series on none of the owner’s lists', async () => {
    const { PEOPLE } = await import(
      '../../../../../../../e2e/stub-api/fixtures/user-profile/people.ts'
    );
    const topRated = await apiFetch<ReadonlyArray<TvSeries>>(
      '/collection/top-rated',
    );
    const [favourite, started, stopped, saved] = topRated.map(({ id }) => id);
    answerApiReads(['/me/library-ids'], () =>
      Response.json({
        favorites: [favourite],
        inProgress: [started],
        started: [],
        stopped: [stopped],
        watched: [],
        watchlist: [saved],
      }),
    );
    const res = await GET(
      appRequest('/u/nina/library?shelf=finished', {
        viewer: PEOPLE.nina.user.id,
      }),
      paramsOf({ username: 'nina' }),
    );
    const { empty } = await res.json();
    expect(empty.suggestionsKind).toBe('seen');
    expect(
      empty.suggestions.map(({ seriesId }: { seriesId: number }) => seriesId),
    ).toEqual(topRated.slice(4, 12).map(({ id }) => id));
  });

  it('says how many were marked as seen only when the page is the whole shelf', async () => {
    const { PEOPLE } = await import(
      '../../../../../../../e2e/stub-api/fixtures/user-profile/people.ts'
    );
    const description = async () => {
      const res = await GET(
        appRequest('/u/seenit/library?shelf=finished', {
          viewer: PEOPLE.seenit.user.id,
        }),
        paramsOf({ username: 'seenit' }),
      );
      return (await res.json()).description;
    };
    expect(await description()).toContain('You marked these two as seen');
    changeApiAnswer(/\/library\/finished$/, (page) => ({
      ...(page as object),
      total: 60,
    }));
    expect(await description()).toContain('Every series watched to its last');
  });

  describe('an empty watchlist', () => {
    const emptyWatchlist = async (
      counts: Readonly<Partial<Record<string, number>>>,
    ) => {
      const { PEOPLE } = await import(
        '../../../../../../../e2e/stub-api/fixtures/user-profile/people.ts'
      );
      const stub = vi.mocked(fetch).getMockImplementation();
      // The stub's day-zero member, with these shelf counts
      vi.mocked(fetch).mockImplementation(async (input, init) => {
        const res = await stub?.(input, init);
        const url = new URL(input instanceof Request ? input.url : `${input}`);
        if (!res || !url.pathname.endsWith('/library')) {
          return res as Response;
        }
        const json = await res.json();
        json.counts = { ...json.counts, ...counts };
        return Response.json(json);
      });
      const res = await GET(
        appRequest('/u/nina/library?shelf=watchlist', {
          viewer: PEOPLE.nina.user.id,
        }),
        paramsOf({ username: 'nina' }),
      );
      return (await res.json()).empty;
    };

    it('is plain when nothing is started: they never saved', async () => {
      const empty = await emptyWatchlist({
        finished: 0,
        stopped: 0,
        'up-to-date': 0,
        watching: 0,
      });
      expect(empty.title).toBe('Nothing saved yet');
      expect(empty.body).toBe('Series you save land here.');
    });

    it('says all clear once series they saved are under way', async () => {
      const empty = await emptyWatchlist({ watching: 2 });
      expect(empty.title).toBe(
        'All clear. Everything you saved, you’ve started.',
      );
    });

    it('says all clear when everything they started is finished or stopped', async () => {
      for (const counts of [{ finished: 3 }, { stopped: 1 }]) {
        const empty = await emptyWatchlist({
          'up-to-date': 0,
          watching: 0,
          ...counts,
        });
        expect(empty.title).toBe(
          'All clear. Everything you saved, you’ve started.',
        );
      }
    });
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
