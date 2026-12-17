import fc from 'fast-check';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { ViewerContext } from '@/auth/viewerContext';

vi.mock('server-only', () => ({}));
vi.mock('next/cache', () => ({ cacheLife: vi.fn(), cacheTag: vi.fn() }));
vi.mock('@/components/up-next/loadUpNextArt', () => ({
  loadUpNextArt: vi.fn(async () => null),
}));

const { continueShowIds, getContinueWatching, getSetup, readAsViewer } =
  await import('./personal');

const RUNS = { numRuns: 100, seed: 20261130 } as const;

const answer = (body: unknown) =>
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => Response.json(body)),
  );

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubEnv('API_URL', 'https://api.test');
  vi.stubEnv('API_KEY', 'key');
});

describe('Continue watching (properties, home-9)', () => {
  it('claims exactly the shows it draws, the first eight of Up next, and counts every one', async () => {
    const upNext = fc
      .uniqueArray(fc.integer({ max: 500, min: 1 }), { maxLength: 30 })
      .map((ids) => ids.map((seriesId) => ({ seriesId })));
    await fc.assert(
      fc.asyncProperty(upNext, async (items) => {
        answer({ upNext: items });
        const claimed = await continueShowIds('token');
        const drawn = await getContinueWatching('token');
        expect(drawn?.items.map((item) => item.seriesId) ?? []).toEqual(
          claimed,
        );
        expect(claimed).toEqual(items.slice(0, 8).map((item) => item.seriesId));
        expect(drawn === null).toBe(items.length === 0);
        if (drawn) {
          expect(drawn.count).toBe(items.length);
          expect(drawn.count).toBeGreaterThanOrEqual(drawn.items.length);
        }
      }),
      RUNS,
    );
  });
});

describe('readAsViewer (properties, home-28)', () => {
  it('reads from the token beside GET /me: null signed out, the read signed in, a failure when a verified session has no profile', async () => {
    const viewers = fc.record({
      hasProfile: fc.boolean(),
      hasToken: fc.boolean(),
    });
    await fc.assert(
      fc.asyncProperty(viewers, async ({ hasProfile, hasToken }) => {
        let profile: (value: unknown) => void = () => {};
        const pending = new Promise((resolve) => {
          profile = resolve;
        });
        const ctx: ViewerContext | null = hasToken
          ? {
              accessToken: 'token',
              id: 'user-1',
              user: () => pending as ReturnType<ViewerContext['user']>,
            }
          : null;
        const read = vi.fn(async (_token: string) => 'row');
        const result = readAsViewer(ctx, read).then(
          (value) => ({ value }),
          () => 'failed' as const,
        );
        // the read starts while the profile is on its way
        await new Promise((resolve) => setTimeout(resolve, 0));
        expect(read.mock.calls).toEqual(hasToken ? [['token']] : []);
        profile(hasProfile ? { id: 'user-1' } : null);
        const expected = !hasToken
          ? { value: null }
          : hasProfile
            ? { value: 'row' }
            : 'failed';
        await expect(result).resolves.toEqual(expected);
      }),
      { ...RUNS, numRuns: 40 },
    );
  });
});

describe('getSetup (properties, home-32)', () => {
  const session = {
    accessToken: 'token',
    user: { createdAt: new Date().toISOString(), id: 'user-1' },
  } as Parameters<typeof getSetup>[0];

  const aParts = fc.record({
    history: fc.boolean(),
    services: fc.boolean(),
    username: fc.boolean(),
    watched: fc.boolean(),
    watching: fc.boolean(),
  });
  const aStatus = fc
    .tuple(aParts, fc.boolean(), fc.boolean())
    .map(([parts, hidden, welcomeSeen]) => ({
      doneCount: Object.values(parts).filter(Boolean).length,
      hidden,
      parts,
      welcomeSeen,
    }));

  /** A status with one field gone or of the wrong kind */
  const aBrokenStatus = fc
    .tuple(
      aStatus,
      fc.constantFrom('doneCount', 'hidden', 'parts', 'parts.watching'),
      fc.constantFrom(undefined, 'yes', [], 7),
    )
    .filter(([, field, wrong]) => !(field === 'doneCount' && wrong === 7))
    .map(([status, field, wrong]) => {
      if (field === 'parts.watching') {
        return { ...status, parts: { ...status.parts, watching: wrong } };
      }
      return { ...status, [field]: wrong };
    });

  beforeEach(() => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
  });

  it('draws the row unless the API hides it, its bars plain progress: every done part, then the open ones', async () => {
    await fc.assert(
      fc.asyncProperty(aStatus, async (status) => {
        answer(status);
        const setup = await getSetup(session, 'GB');
        if (status.hidden) {
          expect(setup).toBeNull();
          return;
        }
        const done = Object.values(status.parts).filter(Boolean).length;
        expect(setup?.bars.map((bar) => bar.done)).toEqual(
          Array.from({ length: 5 }, (_, index) => index < done),
        );
        expect(new Set(setup?.bars.map((bar) => bar.part)).size).toBe(5);
        expect(setup?.count).toBe(`${status.doneCount} of 5 done`);
      }),
      RUNS,
    );
  });

  it('an answer of the wrong shape is not known, never a half-drawn row', async () => {
    await fc.assert(
      fc.asyncProperty(aBrokenStatus, async (broken) => {
        answer(broken);
        await expect(getSetup(session, 'GB')).resolves.toBeUndefined();
      }),
      RUNS,
    );
  });
});
