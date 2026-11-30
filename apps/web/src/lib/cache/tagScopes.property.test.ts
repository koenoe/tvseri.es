import { readFileSync } from 'node:fs';
import path from 'node:path';

import fc from 'fast-check';
import { revalidateTag, updateTag } from 'next/cache';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { revalidateViewerStats } from '@/lib/stats/revalidateViewerStats';
import { sourceFiles } from '@/test/sourceFiles';
import { codeOf, tagBuilders } from '@/test/tagScan';

vi.mock('next/cache', () => ({
  cacheLife: vi.fn(),
  cacheTag: vi.fn(),
  revalidateTag: vi.fn(),
  updateTag: vi.fn(),
}));

fc.configureGlobal({ numRuns: 100, seed: 20261130 });

const SRC = path.resolve(import.meta.dirname, '../..');
const ADMIN_ROUTE = path.resolve(SRC, '../../api/src/routes/admin.ts');

beforeEach(() => {
  vi.mocked(updateTag).mockClear();
  vi.mocked(revalidateTag).mockClear();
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

  const refreshed = tagBuilders(
    codeOf(
      path.join(
        SRC,
        'app/(site)/[id]/[[...slug]]/_components/admin/actions.ts',
      ),
    ),
    'updateTag',
  );

  /**
   * The API answers that carry a show's picked backdrop or title treatment
   * (the show with its images, the trending collection, Duration's rows)
   */
  const carriesPicks = (apiPath: string) =>
    apiPath === '/series/:id' ||
    apiPath === '/collection/trending' ||
    apiPath === '/duration' ||
    apiPath.startsWith('/duration/:') ||
    apiPath === '/duration/weekend';

  /** The API paths a file's code asks for (generic type arguments and all) */
  const apiPaths = (source: string) =>
    [
      ...source.matchAll(/\bapiFetch\s*(?:<[\s\S]*?>)?\(\s*['"`]([^'"`]+)/g),
    ].map((match) => match[1] ?? '');

  it('expires every cached read that keeps a picked image', () => {
    expect(purged).toEqual(
      expect.arrayContaining(['/duration', '/series/', '/collection/trending']),
    );
    const checked: string[] = [];
    const stale = sourceFiles(SRC).flatMap((file) => {
      const source = codeOf(file);
      const paths = apiPaths(source);
      const readsPicks =
        /['"]use cache['"]/.test(source) &&
        (paths.some(carriesPicks) ||
          (/backdrop|titleTreatment/i.test(source) &&
            paths.some((apiPath) =>
              purged.some((prefix) => apiPath.startsWith(prefix)),
            )));
      if (!readsPicks) {
        return [];
      }
      checked.push(path.relative(SRC, file));
      const set = tagBuilders(source, 'cacheTag');
      return [...set].some((name) => refreshed.has(name))
        ? []
        : [path.relative(SRC, file)];
    });
    // The show, the trending collection and Duration are all in the scan
    expect(checked).toEqual(
      expect.arrayContaining([
        'lib/series/loaders.ts',
        'lib/series/trending.ts',
        'app/(site)/_discover/data/duration.ts',
      ]),
    );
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
