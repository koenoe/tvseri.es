import { beforeEach, describe, expect, it, vi } from 'vitest';

import {
  appRequest,
  paramsOf,
  useStubApi,
  verifyStubToken,
} from '../../../../_lib/testing/appCall';
import { expectContract } from '../../../../_lib/testing/contract';

const authClient = vi.hoisted(() => ({ verify: vi.fn() }));
vi.mock('@/auth/client', () => ({ getAuthClient: () => authClient }));
// The cached reads (`'use cache'`) run uncached here, against the stub API
vi.mock('next/cache', () => ({
  cacheLife: () => undefined,
  cacheTag: () => undefined,
}));

const { GET } = await import('./route');

const more = (kind: string, slug: string, cursor: string | null) =>
  GET(
    appRequest(
      `/discover/${kind}/${slug}/more${cursor === null ? '' : `?cursor=${cursor}`}`,
      { viewer: null },
    ),
    paramsOf({ kind, slug }),
  );

const MEDIUM = 'public, s-maxage=604800, stale-while-revalidate=86400';

/**
 * The stub serves a length's list as one page: here its page 2 is page 1's
 * series again, with a page 3 after it
 */
function pagedStub() {
  const stub = vi.mocked(fetch).getMockImplementation();
  vi.mocked(fetch).mockImplementation(async (input, init) => {
    const url = new URL(String(input));
    if (
      url.pathname !== '/duration/under-6-hours' ||
      url.searchParams.get('page') !== '2'
    ) {
      return stub?.(input, init) ?? Promise.reject(new Error('no stub'));
    }
    url.searchParams.delete('page');
    const first = await (stub?.(url.toString(), init) ??
      Promise.reject(new Error('no stub')));
    return Response.json({ ...(await first.json()), nextPage: 3, page: 2 });
  });
}

beforeEach(async () => {
  await useStubApi();
  authClient.verify.mockImplementation(verifyStubToken);
});

describe('GET /api/app/discover/:kind/:slug/more', () => {
  it('reads a length’s grid on: its next page and the cursor after it', async () => {
    pagedStub();
    const res = await more('duration', 'under-6-hours', '2');
    expect(res.status).toBe(200);
    expect(res.headers.get('cache-control')).toBe(MEDIUM);
    const body = await res.json();
    expect(body.nextCursor).toBe('3');
    expect(body.shows.length).toBeGreaterThan(0);
    // each tile with its runtime, as the landing's first page (`toGridShow`)
    expect(body.shows[0]).toMatchObject({
      id: expect.any(Number),
      runtime: expect.stringMatching(/^\d+h( \d+m)?$/),
    });
    await expectContract('discover-landing-more', 'page', body);
  });

  it('answers 404 for another kind, a length that is none, or a cursor the grid never sends', async () => {
    for (const [kind, slug, cursor] of [
      ['genre', 'crime', '2'],
      ['duration', 'forever', '2'],
      ['duration', 'under-6-hours', '1'],
      ['duration', 'under-6-hours', '02'],
      ['duration', 'under-6-hours', '501'],
      ['duration', 'under-6-hours', 'x'],
      ['duration', 'under-6-hours', null],
    ] as const) {
      const res = await more(kind, slug, cursor);
      expect(res.status, `${kind}/${slug}?cursor=${cursor}`).toBe(404);
    }
  });

  it('answers 503 while the page can’t be read, so the app offers to try again', async () => {
    const stub = vi.mocked(fetch).getMockImplementation();
    vi.mocked(fetch).mockImplementation((input, init) =>
      new URL(String(input)).pathname.startsWith('/duration')
        ? Promise.resolve(Response.json({}, { status: 503 }))
        : (stub?.(input, init) ?? Promise.reject(new Error('no stub'))),
    );
    const res = await more('duration', 'under-6-hours', '2');
    expect(res.status).toBe(503);
    expect(res.headers.get('cache-control')).not.toMatch(/public/);
  });
});
