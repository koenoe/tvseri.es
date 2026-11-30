import { readFileSync } from 'node:fs';
import path from 'node:path';

import fc from 'fast-check';
import { cacheTag, revalidateTag, updateTag } from 'next/cache';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { ApiError } from '@/lib/api/client';
import { sourceFiles } from '@/test/sourceFiles';

const { apiFetch } = vi.hoisted(() => ({ apiFetch: vi.fn() }));

vi.mock('next/cache', () => ({
  cacheLife: vi.fn(),
  cacheTag: vi.fn(),
  revalidateTag: vi.fn(),
  updateTag: vi.fn(),
}));
vi.mock('@/lib/api/client', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/api/client')>()),
  apiFetch,
}));

const { loadTrending } = await import('@/app/_not-found/trending');
const { revalidateViewerStats } = await import(
  '@/lib/stats/revalidateViewerStats'
);

fc.configureGlobal({ numRuns: 100, seed: 20261130 });

const SRC = path.resolve(import.meta.dirname, '../..');
const ADMIN_ROUTE = path.resolve(SRC, '../../api/src/routes/admin.ts');

/** Source without comments */
const code = (file: string) =>
  readFileSync(file, 'utf8')
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/\/\/.*$/gm, '');

/** The `tags.*` builders a piece of code passes to `fn(` */
const builders = (source: string, fn: string) =>
  new Set(
    [...source.matchAll(new RegExp(`\\b${fn}\\(\\s*tags\\.(\\w+)`, 'g'))].map(
      (match) => match[1] ?? '',
    ),
  );

/** Every tag any invalidation in the app names: entries under it can expire early */
const invalidated = new Set(
  sourceFiles(SRC).flatMap((file) => {
    const source = code(file);
    return [
      ...builders(source, 'updateTag'),
      ...builders(source, 'revalidateTag'),
      // A loop over a list of built tags (revalidateUser)
      ...(/\b(updateTag|revalidateTag)\(tag\b/.test(source)
        ? [...source.matchAll(/\btags\.(\w+)/g)].map((match) => match[1] ?? '')
        : []),
    ];
  }),
);

const TRENDING = Array.from({ length: 3 }, (_, index) => ({
  id: index + 1,
  posterImage: `https://image.tmdb.org/p${index}.jpg`,
  slug: `show-${index}`,
  title: `Show ${index}`,
}));

beforeEach(() => {
  vi.mocked(cacheTag).mockClear();
  vi.mocked(updateTag).mockClear();
  vi.mocked(revalidateTag).mockClear();
  apiFetch.mockReset();
});

describe("the 404's reads", () => {
  it('set no tag an invalidation names, whatever the API answers', async () => {
    expect([...invalidated]).toEqual(
      expect.arrayContaining(['home', 'duration', 'series', 'stats']),
    );
    await fc.assert(
      fc.asyncProperty(
        fc.constantFrom('shows', 'empty', 'outage' as const),
        async (answer) => {
          vi.mocked(cacheTag).mockClear();
          apiFetch.mockImplementation(async () => {
            if (answer === 'outage') {
              throw new ApiError(503);
            }
            return answer === 'shows' ? TRENDING : [];
          });
          await loadTrending();
          // The 404 is baked into every page: such a tag would expire them all
          const set = vi.mocked(cacheTag).mock.calls.flat().map(String);
          expect(
            set.filter((tag) =>
              [...invalidated].some(
                (name) => tag === name || tag.startsWith(`${name}:`),
              ),
            ),
          ).toEqual([]);
        },
      ),
      { numRuns: 20 },
    );
  });
});

describe('the admin image refresh', () => {
  /** API paths the admin route purges at the CDN: they carry the picks */
  const purged = [
    ...(
      /invalidatePaths\(\[([^\]]*)\]/.exec(
        readFileSync(ADMIN_ROUTE, 'utf8'),
      )?.[1] ?? ''
    ).matchAll(/[`'"]([^`'"*$]+)/g),
  ].map((match) => match[1] ?? '');

  const refreshed = builders(
    code(
      path.join(
        SRC,
        'app/(site)/[id]/[[...slug]]/_components/admin/actions.ts',
      ),
    ),
    'updateTag',
  );

  it('expires every cached read that keeps a picked image', () => {
    expect(purged).toEqual(expect.arrayContaining(['/duration', '/series/']));
    const stale = sourceFiles(SRC).flatMap((file) => {
      const source = code(file);
      const readsPicks =
        /['"]use cache['"]/.test(source) &&
        /backdrop|titleTreatment/i.test(source) &&
        [...source.matchAll(/apiFetch(?:<[^>]*>)?\(\s*['"`]([^'"`]+)/g)].some(
          (match) =>
            purged.some((prefix) => (match[1] ?? '').startsWith(prefix)),
        );
      if (!readsPicks) {
        return [];
      }
      const set = builders(source, 'cacheTag');
      return [...set].some((name) => refreshed.has(name))
        ? []
        : [path.relative(SRC, file)];
    });
    expect(stale).toEqual([]);
  });
});

describe("a mark's stats refresh", () => {
  it('marks the stats tag stale, never updateTag (which re-renders the page)', () => {
    fc.assert(
      fc.property(fc.stringMatching(/^[0-9A-Z]{26}$/), (viewerId) => {
        vi.mocked(updateTag).mockClear();
        vi.mocked(revalidateTag).mockClear();
        revalidateViewerStats(viewerId);
        expect(vi.mocked(updateTag)).not.toHaveBeenCalled();
        expect(vi.mocked(revalidateTag).mock.calls).toEqual([
          [`stats:${viewerId}`, 'max'],
        ]);
      }),
      { numRuns: 20 },
    );
  });
});
