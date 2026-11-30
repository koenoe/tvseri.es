import { HOME_MOMENTS_VERSION } from '@tvseri.es/constants';
import fc from 'fast-check';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const { apiFetch, cacheLife } = vi.hoisted(() => ({
  apiFetch: vi.fn(),
  cacheLife: vi.fn(),
}));

vi.mock('next/cache', () => ({ cacheLife, cacheTag: vi.fn() }));
vi.mock('@/lib/api/client', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/api/client')>()),
  apiFetch,
}));

const { ApiError } = await import('@/lib/api/client');
const { getFeature, getToy } = await import('./home');

fc.configureGlobal({ numRuns: 150, seed: 20261130 });

const TODAY = Date.UTC(2026, 10, 14, 12);

const dayOf = (offset: number) =>
  new Date(TODAY + offset * 86_400_000).toISOString().slice(0, 10);

/** What the API answers for a day's moment */
type Answer =
  | Readonly<{ kind: 'build'; offset: number }>
  | Readonly<{ kind: 'none' }>
  | Readonly<{ kind: 'outage' }>;

const answer: fc.Arbitrary<Answer> = fc.oneof(
  // The asked day's build, or another day's standing in
  fc.record({
    kind: fc.constant('build' as const),
    offset: fc.integer({ max: 2, min: -2 }),
  }),
  fc.constant({ kind: 'none' as const }),
  fc.constant({ kind: 'outage' as const }),
);

beforeEach(() => {
  vi.useFakeTimers({ now: TODAY, toFake: ['Date'] });
});

afterEach(() => {
  vi.useRealTimers();
});

describe("Home's moments of the day", () => {
  it('ask with the moments version, and keep a stand-in only for the outage life', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.constantFrom('feature', 'toy' as const),
        // Home asks for yesterday, today or tomorrow (the API's window)
        fc.integer({ max: 1, min: -1 }),
        answer,
        async (moment, dayOffset, reply) => {
          const day = dayOf(dayOffset);
          apiFetch.mockReset();
          cacheLife.mockClear();
          apiFetch.mockImplementation(async () => {
            if (reply.kind === 'outage') {
              throw new ApiError(503);
            }
            if (reply.kind === 'none') {
              return null;
            }
            const date = dayOf(dayOffset + reply.offset);
            return moment === 'feature'
              ? { date, feature: { kind: 'spotlight', series: [] } }
              : { date, toy: { kind: 'versus' } };
          });

          await (moment === 'feature' ? getFeature(day) : getToy(day));

          // The version is in the request URL, so the CDN's copy misses too
          expect(apiFetch).toHaveBeenCalledTimes(1);
          const [, options] = apiFetch.mock.calls[0] as [
            string,
            Readonly<{ query: Readonly<Record<string, unknown>> }>,
          ];
          expect(options.query).toMatchObject({
            date: day,
            v: HOME_MOMENTS_VERSION,
          });
          const standIn = reply.kind === 'build' && reply.offset !== 0;
          expect(cacheLife.mock.calls).toEqual([
            [standIn || reply.kind === 'outage' ? 'unavailable' : 'medium'],
          ]);
        },
      ),
    );
  });
});
