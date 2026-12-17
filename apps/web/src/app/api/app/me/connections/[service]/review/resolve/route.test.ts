import { beforeEach, describe, expect, it, vi } from 'vitest';

import {
  answerApiReads,
  appRequest,
  paramsOf,
  useStubApi,
  verifyStubToken,
} from '../../../../../_lib/testing/appCall';
import { expectContract } from '../../../../../_lib/testing/contract';
import {
  ambiguous,
  SEASON_1,
  TOP_BOY,
} from '../../../../../_lib/testing/reviewEntries';

const authClient = vi.hoisted(() => ({ verify: vi.fn() }));
const catalogue = vi.hoisted(() => ({
  loadSeason: vi.fn(),
  loadSeries: vi.fn(),
  revalidateViewerStats: vi.fn(),
}));
vi.mock('@/auth/client', () => ({ getAuthClient: () => authClient }));
vi.mock('next/cache', () => ({
  cacheLife: () => undefined,
  cacheTag: () => undefined,
}));
// The matcher's catalogue reads, as the web action's tests stub them
vi.mock('@/lib/series/forWrite', () => ({
  loadSeasonForWrite: catalogue.loadSeason,
  loadSeriesForWrite: catalogue.loadSeries,
}));
vi.mock('@/lib/import/loaders', () => ({ searchSeries: vi.fn() }));
vi.mock('@/lib/stats/revalidateViewerStats', () => ({
  revalidateViewerStats: catalogue.revalidateViewerStats,
}));

beforeEach(async () => {
  await useStubApi();
  authClient.verify.mockImplementation(verifyStubToken);
  catalogue.loadSeries.mockResolvedValue(TOP_BOY);
  catalogue.loadSeason.mockResolvedValue(SEASON_1);
  catalogue.revalidateViewerStats.mockReset();
});

const { POST } = await import('./route');

const PATH = '/me/connections/netflix/unresolved/resolve';

const resolve = (body: unknown, service = 'netflix') =>
  POST(
    appRequest(`/me/connections/${service}/review/resolve`, {
      body: JSON.stringify(body),
      method: 'POST',
    }),
    paramsOf({ service }),
  );

/** The API's resolve, one answer per chunk in turn; the keys each posted */
const answerResolve = (...answers: ReadonlyArray<Response>) => {
  const posted: Array<ReadonlyArray<string>> = [];
  answerApiReads([PATH], ({ body }) => {
    const { keys } = body as { keys: ReadonlyArray<string> };
    const answer = answers[posted.length] ?? answers.at(-1);
    posted.push(keys);
    return answer ? answer.clone() : Response.json({ written: keys.length });
  });
  return posted;
};

const entryOf = ({ key, row, watchedAt }: ReturnType<typeof ambiguous>) => ({
  key,
  row,
  watchedAt,
});

const SERIES_PICK = { kind: 'series', seriesId: 7 } as const;

const many = (count: number) =>
  Array.from({ length: count }, (_, index) =>
    entryOf(ambiguous(String(9000 + index), 'One')),
  );

describe('POST /api/app/me/connections/:service/review/resolve', () => {
  it('writes what the pick settles, and asks again about the rest as its own item', async () => {
    const posted = answerResolve(Response.json({ written: 1 }));
    const res = await resolve({
      entries: [
        entryOf(ambiguous('8101', 'One')),
        entryOf(ambiguous('8103', 'Episode 9')),
      ],
      label: 'Top Boy (2019)',
      pick: SERIES_PICK,
    });
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(posted).toEqual([['8101']]);
    expect(body.closed).toEqual(['8101']);
    expect(body.failed).toBeNull();
    expect(body.toast).toBe('Marked 1 episode of Top Boy (2019)');
    // 8103 leaves the Top Boy item: it's asked again, which episode it was
    const [question] = body.open[1].items;
    expect(question).toMatchObject({
      ask: {
        kind: 'episode',
        prompt: 'Top Boy (2019) · Season 1: which episode was it?',
        seriesId: 7,
      },
      key: 'en:8103',
    });
    expect(question.entries.map(({ key }: { key: string }) => key)).toEqual([
      '8103',
    ]);
    expect(catalogue.revalidateViewerStats).toHaveBeenCalledTimes(1);
    await expectContract('connection-review-resolve', 'partial', body);
  });

  it('names the picked series itself when the pick came from a search', async () => {
    answerResolve(Response.json({ written: 2 }));
    const body = await (
      await resolve({
        entries: [
          entryOf(ambiguous('8101', 'One')),
          entryOf(ambiguous('8103', 'Two')),
        ],
        pick: SERIES_PICK,
      })
    ).json();
    expect(body.toast).toBe('Marked 2 episodes of Top Boy (2019)');
    expect(
      body.open.flatMap(({ items }: { items: unknown[] }) => items),
    ).toEqual([]);
  });

  it('asks for another pick when none of it fits', async () => {
    const posted = answerResolve();
    const body = await (
      await resolve({
        entries: [entryOf(ambiguous('8103', 'Episode 9'))],
        label: 'Top Boy (2019)',
        pick: SERIES_PICK,
      })
    ).json();
    expect(posted).toEqual([]);
    expect(body.closed).toEqual([]);
    expect(body.toast).toBe(
      'No episode of Top Boy (2019) fits. Pick one from the list.',
    );
  });

  it('keeps what a long pick closed before a failure, and words the failure', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const entries = many(150);
    answerResolve(
      Response.json({ written: 100 }),
      Response.json({ message: 'down' }, { status: 503 }),
    );
    const res = await resolve({
      entries,
      label: 'Top Boy (2019)',
      pick: SERIES_PICK,
    });
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.closed).toEqual(entries.slice(0, 100).map(({ key }) => key));
    expect(body.failed).toBe('That didn’t save. Try again.');
    expect(body.toast).toBeNull();
    await expectContract('connection-review-resolve', 'part-way', body);
  });

  it('answers a refused session as one however far it got, so the app signs out or refreshes', async () => {
    const entries = many(150);
    answerResolve(
      Response.json({ written: 100 }),
      Response.json({ message: 'AccountGone' }, { status: 401 }),
    );
    const gone = await resolve({
      entries,
      label: 'Top Boy (2019)',
      pick: SERIES_PICK,
    });
    expect(gone.status).toBe(401);
    expect(await gone.json()).toEqual({ error: 'AccountGone' });
    answerResolve(
      Response.json({ written: 100 }),
      Response.json({ message: 'Unauthorized' }, { status: 401 }),
    );
    const refused = await resolve({
      entries,
      label: 'Top Boy (2019)',
      pick: SERIES_PICK,
    });
    expect(refused.status).toBe(401);
  });

  it('is a failed write when nothing closed', async () => {
    answerResolve(Response.json({ message: 'down' }, { status: 503 }));
    const res = await resolve({
      entries: [entryOf(ambiguous('8101', 'One'))],
      label: 'Top Boy (2019)',
      pick: SERIES_PICK,
    });
    expect(res.status).toBe(502);
  });

  it('refuses what isn’t a pick for the viewer’s own entries, without calling the API', async () => {
    const posted = answerResolve();
    const entry = entryOf(ambiguous('8101', 'One'));
    expect((await resolve({ entries: [], pick: SERIES_PICK })).status).toBe(
      400,
    );
    expect(
      (
        await resolve({
          entries: [{ ...entry, key: '../x' }],
          pick: SERIES_PICK,
        })
      ).status,
    ).toBe(400);
    expect(
      (
        await resolve({
          entries: [entry],
          pick: { kind: 'series', seriesId: 0 },
        })
      ).status,
    ).toBe(400);
    expect(
      (await resolve({ entries: [entry], extra: true, pick: SERIES_PICK }))
        .status,
    ).toBe(400);
    expect(
      (await resolve({ entries: [entry], pick: SERIES_PICK }, 'hulu')).status,
    ).toBe(404);
    expect(posted).toEqual([]);
  });
});
