import fc from 'fast-check';
import { describe, expect, it, vi } from 'vitest';

import { ApiError } from '@/lib/api/client';
import { acrossCacheBoundary } from '@/lib/cache/testing/cacheBoundary';

const { apiFetch, cacheLife, cacheTag } = vi.hoisted(() => ({
  apiFetch: vi.fn(),
  cacheLife: vi.fn(),
  cacheTag: vi.fn(),
}));

vi.mock('next/cache', () => ({ cacheLife, cacheTag }));
vi.mock('@/lib/api/client', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/api/client')>()),
  apiFetch,
}));
// The real cached loader as Next serves it: the first call fills the entry,
// later ones get the entry (until a test empties it)
const { entries } = vi.hoisted(() => ({
  entries: new Map<number, Promise<unknown>>(),
}));
vi.mock('./loaders', async (importOriginal) => {
  const loaders = await importOriginal<typeof import('./loaders')>();
  const fill = acrossCacheBoundary(loaders.loadSeries);
  const loadSeries = (id: number) => {
    const entry = entries.get(id) ?? fill(id);
    entries.set(id, entry);
    return entry;
  };
  return { ...loaders, loadSeries };
});

const { loadSeriesForWrite } = await import('./forWrite');
const { loadSeries } = await import('./loaders');

fc.configureGlobal({ numRuns: 200, seed: 20261130 });

/** How one API read of the show goes */
type Answer =
  | Readonly<{ kind: 'show' }>
  | Readonly<{ kind: 'unknown' }>
  | Readonly<{ kind: 'outage'; status: 0 | 429 | 500 | 502 | 503 }>;

const answer: fc.Arbitrary<Answer> = fc.oneof(
  fc.constant({ kind: 'show' as const }),
  fc.constant({ kind: 'unknown' as const }),
  fc.record({
    kind: fc.constant('outage' as const),
    status: fc.constantFrom(0, 429, 500, 502, 503 as const),
  }),
);

const SHOW = { id: 7, title: 'Show' };

const respond = (next: Answer) =>
  next.kind === 'show'
    ? Promise.resolve(SHOW)
    : next.kind === 'unknown'
      ? Promise.resolve(null)
      : Promise.reject(new ApiError(next.status));

describe('loadSeriesForWrite', () => {
  it('never trusts a cached outage, and reads the API at most once', async () => {
    await fc.assert(
      fc.asyncProperty(
        // What an earlier visit left in the cache entry (none: empty)
        fc.option(answer, { nil: undefined }),
        answer,
        fc.integer({ max: 9999, min: 1 }),
        async (earlier, now, id) => {
          entries.clear();
          if (earlier) {
            apiFetch.mockImplementationOnce(() => respond(earlier));
            await loadSeries(id);
          }
          apiFetch.mockReset();
          apiFetch.mockImplementation(() => respond(now));

          const outcome = await loadSeriesForWrite(id).then(
            (value) => ({ value }),
            (error: unknown) => ({ error }),
          );

          const cachedShow = earlier && earlier.kind !== 'outage';
          // A show or a 404 in the entry is used as is; otherwise one read
          expect(apiFetch).toHaveBeenCalledTimes(cachedShow ? 0 : 1);
          const decides = cachedShow ? earlier : now;
          if (decides.kind === 'show') {
            expect(outcome).toEqual({ value: SHOW });
          } else if (decides.kind === 'unknown') {
            expect(outcome).toEqual({ value: null });
          } else {
            // Still down: the write fails as an API failure
            expect('error' in outcome && outcome.error).toBeInstanceOf(
              ApiError,
            );
          }
        },
      ),
    );
  });
});
