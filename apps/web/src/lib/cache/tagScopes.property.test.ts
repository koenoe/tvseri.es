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

  it('expires every cached read that keeps a picked image', () => {
    expect(purged).toEqual(expect.arrayContaining(['/duration', '/series/']));
    let checked = 0;
    const stale = sourceFiles(SRC).flatMap((file) => {
      const source = codeOf(file);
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
      checked++;
      const set = tagBuilders(source, 'cacheTag');
      return [...set].some((name) => refreshed.has(name))
        ? []
        : [path.relative(SRC, file)];
    });
    expect(checked).toBeGreaterThan(0);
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
