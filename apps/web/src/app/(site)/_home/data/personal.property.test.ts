import fc from 'fast-check';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const { auth, tokenViewer } = vi.hoisted(() => ({
  auth: vi.fn(),
  tokenViewer: vi.fn(),
}));

vi.mock('server-only', () => ({}));
vi.mock('next/cache', () => ({ cacheLife: vi.fn(), cacheTag: vi.fn() }));
vi.mock('@/auth', () => ({ default: auth }));
vi.mock('@/auth/viewer', () => ({ getViewer: tokenViewer }));
vi.mock('@/components/up-next/loadUpNextArt', () => ({
  loadUpNextArt: vi.fn(async () => null),
}));

const { continueShowIds, getContinueWatching, getGetStarted, readAsViewer } =
  await import('./personal');

const RUNS = { numRuns: 100, seed: 20261130 } as const;

/** The API answers every request with `body` */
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
        tokenViewer.mockResolvedValue(
          hasToken ? { accessToken: 'token', id: 'user-1' } : null,
        );
        let profile: (value: unknown) => void = () => {};
        auth.mockReturnValue(
          new Promise((resolve) => {
            profile = resolve;
          }),
        );
        const read = vi.fn(async (_token: string) => 'row');
        const result = readAsViewer(read).then(
          (value) => ({ value }),
          () => 'failed' as const,
        );
        // the read starts while the profile is on its way
        await new Promise((resolve) => setTimeout(resolve, 0));
        expect(read.mock.calls).toEqual(hasToken ? [['token']] : []);
        profile(
          hasProfile
            ? { accessToken: 'token', user: { id: 'user-1' } }
            : { user: null },
        );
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

describe('getGetStarted (properties, home-32)', () => {
  const session = {
    accessToken: 'token',
    user: { createdAt: new Date().toISOString(), id: 'user-1' },
  } as Parameters<typeof getGetStarted>[0];

  /** A status as the API sends it */
  const aStatus = fc.record({
    doneAt: fc.option(fc.nat(), { nil: null }),
    doneCount: fc.integer({ max: 3, min: 0 }),
    hidden: fc.boolean(),
    steps: fc.record({
      alreadySeen: fc.boolean(),
      history: fc.boolean(),
      services: fc.boolean(),
    }),
  });

  /** A status with one field gone or of the wrong kind */
  const aBrokenStatus = fc
    .tuple(
      aStatus,
      fc.constantFrom(
        'doneAt',
        'doneCount',
        'hidden',
        'steps',
        'steps.history',
      ),
      fc.constantFrom(undefined, 'yes', [], 7),
    )
    .filter(([, field, wrong]) => !(field === 'doneCount' && wrong === 7))
    .filter(([, field, wrong]) => !(field === 'doneAt' && wrong === 7))
    .map(([status, field, wrong]) => {
      if (field === 'steps.history') {
        return { ...status, steps: { ...status.steps, history: wrong } };
      }
      return { ...status, [field]: wrong };
    });

  beforeEach(() => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
  });

  it('draws a status as it came, or nothing once it is done', async () => {
    await fc.assert(
      fc.asyncProperty(aStatus, async (status) => {
        answer(status);
        const done = status.hidden || status.doneCount >= 3;
        await expect(getGetStarted(session)).resolves.toEqual(
          done ? null : status,
        );
      }),
      RUNS,
    );
  });

  it('an answer of the wrong shape is a failed read, never a half-drawn block', async () => {
    await fc.assert(
      fc.asyncProperty(aBrokenStatus, async (broken) => {
        answer(broken);
        await expect(getGetStarted(session)).rejects.toMatchObject({
          code: 'ApiInvalidResponse',
          name: 'ApiError',
        });
      }),
      RUNS,
    );
  });
});
