import { beforeEach, describe, expect, it, vi } from 'vitest';

import {
  appRequest,
  paramsOf,
  useStubApi,
  verifyStubToken,
} from '../../_lib/testing/appCall';
import { expectContract } from '../../_lib/testing/contract';

const authClient = vi.hoisted(() => ({ verify: vi.fn() }));
vi.mock('@/auth/client', () => ({ getAuthClient: () => authClient }));
// The cached reads (`'use cache'`) run uncached here, against the stub API
vi.mock('next/cache', () => ({
  cacheLife: () => undefined,
  cacheTag: () => undefined,
}));

const { GET } = await import('./route');

const index = (kind: string) =>
  GET(appRequest(`/discover/${kind}`, { viewer: null }), paramsOf({ kind }));

/** The stub answers 503 for every API path `pattern` matches */
function failing(pattern: RegExp) {
  const stub = vi.mocked(fetch).getMockImplementation();
  vi.mocked(fetch).mockImplementation((input, init) =>
    pattern.test(new URL(String(input)).pathname)
      ? Promise.resolve(Response.json({}, { status: 503 }))
      : (stub?.(input, init) ?? Promise.reject(new Error('no stub'))),
  );
}

const MEDIUM = 'public, s-maxage=604800, stale-while-revalidate=86400';
const OUTAGE = 'public, s-maxage=30, stale-while-revalidate=86400';

type Chip = Readonly<{
  label: string;
  target: Readonly<{ kind: string; slug: string }>;
}>;

beforeEach(async () => {
  await useStubApi();
  authClient.verify.mockImplementation(verifyStubToken);
});

describe('GET /api/app/discover/:kind', () => {
  it('answers 404 for a kind without an index', async () => {
    for (const kind of ['genre', 'theme', 'duration', 'person']) {
      expect((await index(kind)).status, kind).toBe(404);
    }
  });

  it('answers the decades oldest first, with their count and end card', async () => {
    const res = await index('decade');
    expect(res.status).toBe(200);
    expect(res.headers.get('cache-control')).toBe(MEDIUM);
    const body = await res.json();
    expect(body).toMatchObject({
      end: {
        line: 'There are more ways to browse.',
        title: 'That’s every decade',
      },
      failed: false,
      // every index's ground, a shade darker than the site's
      ground: '#121718',
      kind: 'decade',
      title: 'Decades',
    });
    expect(body.meta).toEqual({
      icon: 'calendar',
      text: `${body.chips.length} decades`,
    });
    expect(body.chips.slice(0, 2)).toEqual([
      { label: '1940s', target: { kind: 'decade', slug: '1940s' } },
      { label: '1950s', target: { kind: 'decade', slug: '1950s' } },
    ]);
    await expectContract('discover-index', 'decade', body);
  });

  it('answers the networks A to Z, each opening its landing', async () => {
    const body = await (await index('network')).json();
    expect(body.meta.icon).toBe('variantTv');
    expect(body.chips[0].label).toBe('ABC');
    expect(
      body.chips.every(({ target }: Chip) => target.kind === 'network'),
    ).toBe(true);
    await expectContract('discover-index', 'network', body);
  });

  it('answers the countries with series, A to Z, by their English names', async () => {
    const res = await index('country');
    expect(res.headers.get('cache-control')).toBe(MEDIUM);
    const body = await res.json();
    expect(body.title).toBe('Countries');
    expect(body.meta).toEqual({
      icon: 'globe',
      text: `${body.chips.length} countries`,
    });
    expect(body.chips).toContainEqual({
      label: 'United Kingdom',
      target: { kind: 'country', slug: 'gb' },
    });
    const labels = body.chips.map(({ label }: Chip) => label);
    expect(labels).toEqual(
      [...labels].sort((a: string, b: string) => a.localeCompare(b, 'en')),
    );
    await expectContract('discover-index', 'country', body);
  });

  it('answers the languages by their English names', async () => {
    const body = await (await index('language')).json();
    expect(body.meta.icon).toBe('language');
    expect(body.chips).toContainEqual({
      label: 'Japanese',
      target: { kind: 'language', slug: 'ja' },
    });
    await expectContract('discover-index', 'language', body);
  });

  it('answers failed, without a count or chips, for the outage life', async () => {
    failing(/^\/discover\/countries$/);
    const res = await index('country');
    expect(res.status).toBe(200);
    expect(res.headers.get('cache-control')).toBe(OUTAGE);
    const body = await res.json();
    expect(body).toMatchObject({
      chips: [],
      end: { title: 'That’s every country' },
      failed: true,
      meta: null,
      title: 'Countries',
    });
    await expectContract('discover-index', 'failed', body);
  });
});
