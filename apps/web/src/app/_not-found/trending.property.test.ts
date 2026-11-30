import path from 'node:path';

import fc from 'fast-check';
import { cacheLife, cacheTag } from 'next/cache';
import { describe, expect, it, vi } from 'vitest';

import { ApiError } from '@/lib/api/client';
import { invalidatedTags } from '@/test/tagScan';

const { apiFetch } = vi.hoisted(() => ({ apiFetch: vi.fn() }));

vi.mock('next/cache', () => ({ cacheLife: vi.fn(), cacheTag: vi.fn() }));
vi.mock('@/lib/api/client', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/api/client')>()),
  apiFetch,
}));

const { loadTrending } = await import('./trending');

fc.configureGlobal({ numRuns: 20, seed: 20261130 });

const invalidated = [
  ...invalidatedTags(path.resolve(import.meta.dirname, '../..')),
];

const TRENDING = Array.from({ length: 3 }, (_, index) => ({
  id: index + 1,
  posterImage: `https://image.tmdb.org/p${index}.jpg`,
  slug: `show-${index}`,
  title: `Show ${index}`,
}));

describe("the 404's reads", () => {
  it('set no tag an invalidation names, and keep an outage only for its life', async () => {
    expect(invalidated).toEqual(
      expect.arrayContaining(['home', 'duration', 'series', 'stats']),
    );
    await fc.assert(
      fc.asyncProperty(
        fc.constantFrom('shows', 'empty', 'outage' as const),
        async (answer) => {
          vi.mocked(cacheTag).mockClear();
          vi.mocked(cacheLife).mockClear();
          apiFetch.mockReset();
          apiFetch.mockImplementation(async () => {
            if (answer === 'outage') {
              throw new ApiError(503);
            }
            return answer === 'shows' ? TRENDING : [];
          });
          await loadTrending();
          // The 404 is baked into every page: a tag an invalidation names
          // would expire them all, so it sets none at all
          const set = vi.mocked(cacheTag).mock.calls.flat().map(String);
          expect(
            set.filter((tag) =>
              invalidated.some(
                (name) => tag === name || tag.startsWith(`${name}:`),
              ),
            ),
          ).toEqual([]);
          expect(set).toEqual([]);
          // An outage's empty row is kept only for the outage life
          expect(vi.mocked(cacheLife).mock.calls).toEqual([
            [answer === 'outage' ? 'unavailable' : 'short'],
          ]);
        },
      ),
    );
  });
});
