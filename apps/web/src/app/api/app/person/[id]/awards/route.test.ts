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
// The cached reads (`'use cache'`) run uncached here, against the stub API
vi.mock('next/cache', () => ({
  cacheLife: () => undefined,
  cacheTag: () => undefined,
}));

const { GET } = await import('./route');

const get = (id: string) =>
  GET(appRequest(`/person/${id}/awards`, { viewer: null }), paramsOf({ id }));

beforeEach(async () => {
  await useStubApi();
  authClient.verify.mockImplementation(verifyStubToken);
});

describe('GET /api/app/person/:id/awards', () => {
  it('answers the awards sheet: its title and counts, wins then nominations', async () => {
    const res = await get('17419');
    expect(res.status).toBe(200);
    expect(res.headers.get('cache-control')).toBe(
      'public, s-maxage=604800, stale-while-revalidate=86400',
    );
    const body = await res.json();
    expect(body.counts).toBe(
      `${body.won.length} wins, ${body.nominated.length} nominations`,
    );
    expect(body.won[0]).toEqual({
      award: expect.stringMatching(/^[A-Z]/),
      work: expect.any(String),
      year: expect.stringMatching(/^\d{4}$/),
    });
    await expectContract('person-awards', 'cranston', body);
  });

  it('is kept a day, not a week, while Wikidata knows none yet', async () => {
    answerApiReads([/\/family-and-awards$/], () =>
      Response.json({ awards: null, family: null }),
    );
    const res = await get('17419');
    expect(res.headers.get('cache-control')).toBe(
      'public, s-maxage=86400, stale-while-revalidate=21600',
    );
    expect(await res.json()).toMatchObject({ nominated: [], won: [] });
  });

  it('is a failed read while Wikidata is down', async () => {
    answerApiReads([/\/family-and-awards$/], () =>
      Response.json({ awards: null, degraded: true, family: null }),
    );
    expect((await get('17419')).status).toBe(502);
  });

  it('is 404 for no person', async () => {
    expect((await get('999999')).status).toBe(404);
  });
});
