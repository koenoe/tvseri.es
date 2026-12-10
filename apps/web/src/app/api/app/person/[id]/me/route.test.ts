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
// The cached reads (`'use cache'`) run uncached here, against the stub API
vi.mock('next/cache', () => ({
  cacheLife: () => undefined,
  cacheTag: () => undefined,
}));

const { GET } = await import('./route');
const { GET: page } = await import('../route');

const get = (id: string, viewer?: string | null) =>
  GET(appRequest(`/person/${id}/me`, { viewer }), paramsOf({ id }));

beforeEach(async () => {
  await useStubApi();
  authClient.verify.mockImplementation(verifyStubToken);
});

describe('GET /api/app/person/:id/me', () => {
  it('answers the viewer’s watched line and the mark on each of the person’s series', async () => {
    const res = await get('17419');
    expect(res.status).toBe(200);
    expect(res.headers.get('cache-control')).toBe('private, no-cache');
    const body = await res.json();
    // counted as the Series list counts them, read beside the marks
    expect(body.watched).toEqual({
      episodes: '74 episodes',
      series: expect.stringMatching(/^3 of \d+ series$/),
    });
    const breakingBad = body.credits.find(
      (credit: { seriesId: number }) => credit.seriesId === 1396,
    );
    expect(breakingBad).toMatchObject({
      complete: true,
      count: '62 of 62 watched',
      fraction: 1,
      row: 'Watched',
      short: 'Watched',
      tally: '62 of 62',
    });
    const partial = body.credits.find(
      (credit: { seriesId: number }) => credit.seriesId === 103768,
    );
    expect(partial).toMatchObject({
      complete: false,
      row: '10 of 20 watched',
      short: '10 of 20',
      tally: '10 of 20',
    });
    expect(partial.fraction).toBeGreaterThan(0);
    expect(partial.fraction).toBeLessThan(1);
    await expectContract('person-me', 'cranston', body);
  });

  it('fills the watched share of a charted series’ runs in order, on the chart’s own positions', async () => {
    const [me, chart] = await Promise.all([
      get('17419').then((res) => res.json()),
      page(appRequest('/person/17419'), paramsOf({ id: '17419' }))
        .then((res) => res.json())
        .then((body) => body.career.chart),
    ]);
    const row = chart.rows.find((item: { id: number }) => item.id === 1396);
    const credit = me.credits.find(
      (item: { seriesId: number }) => item.seriesId === 1396,
    );
    // all watched: one lit piece per run, exactly the runs
    expect(credit.fill).toEqual(
      row.runs.map((run: { end: number; start: number }) => ({
        ...run,
        lit: true,
      })),
    );
    const partial = me.credits.find(
      (item: { seriesId: number }) => item.seriesId === 103768,
    );
    expect(partial.fill.some((piece: { lit: boolean }) => piece.lit)).toBe(
      true,
    );
    expect(partial.fill.some((piece: { lit: boolean }) => !piece.lit)).toBe(
      true,
    );
  });

  it('answers no line when the viewer watched none of their work', async () => {
    const body = await (await get('1721838')).json();
    expect(body).toEqual({ credits: [], watched: null });
    await expectContract('person-me', 'degus', body);
  });

  it('is a failed read, never "watched nothing", when the viewer’s marks can’t be read', async () => {
    const stub = vi.mocked(fetch).getMockImplementation();
    vi.mocked(fetch).mockImplementation((input, init) =>
      new URL(String(input)).pathname.endsWith('/watched')
        ? Promise.resolve(Response.json({}, { status: 503 }))
        : (stub?.(input, init) ?? Promise.reject(new Error('no stub'))),
    );
    const res = await get('17419');
    expect(res.status).toBe(502);
    expect(await res.json()).toEqual({ error: 'Failed' });
  });

  it('is 401 signed out', async () => {
    expect((await get('17419', null)).status).toBe(401);
  });

  it('is 404 for no person', async () => {
    expect((await get('999999')).status).toBe(404);
  });
});
