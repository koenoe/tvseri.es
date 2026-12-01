import { WATCH_SOURCES, type WatchedItem } from '@tvseri.es/schemas';
import fc from 'fast-check';
import { describe, expect, it, vi } from 'vitest';

import { loadHistoryPage } from './pages';

/**
 * History's page reads over any run of API pages (History invariants
 * history-27 and the web's half of history-26).
 */

fc.configureGlobal({ numRuns: 200, seed: 20261130 });

const apiFetch = vi.fn();

vi.mock('@/lib/api/client', () => ({
  apiFetch: (...args: unknown[]) => apiFetch(...args),
}));

/** The 50 reads a filtered page may take (pages.ts: FILTERED_READS) */
const FILTERED_READS = 50;

const watched = (episodeNumber: number): WatchedItem => ({
  episodeNumber,
  episodeTitle: '',
  posterImage: '',
  posterPath: '',
  runtime: 30,
  seasonNumber: 1,
  seriesId: 1,
  slug: 'one',
  title: 'One',
  userId: 'u1',
  watchedAt: 1_700_000_000_000 - episodeNumber,
});

/**
 * What the API answers, read after read: a filtered page can come back
 * short or empty with a cursor (the scan cap), the last one has none
 */
const apiPageArb = fc.record({
  items: fc.oneof(fc.constant(0), fc.constant(0), fc.nat({ max: 3 })),
  newer: fc.option(fc.integer({ max: 2_000_000_000_000, min: 0 }), {
    nil: undefined,
  }),
});
const emptyPageArb = fc.record({
  items: fc.constant(0),
  newer: fc.option(fc.integer({ max: 2_000_000_000_000, min: 0 }), {
    nil: undefined,
  }),
});
const apiPagesArb = fc.oneof(
  fc.array(apiPageArb, { maxLength: 30, minLength: 1 }),
  // a rare source: a long run of empty pages around the 50-read cap, then anything
  fc
    .tuple(
      fc.array(emptyPageArb, { maxLength: 52, minLength: 48 }),
      fc.array(apiPageArb, { maxLength: 4 }),
    )
    .map(([empty, rest]) => [...empty, ...rest]),
);

type ApiPages = ReadonlyArray<Readonly<{ items: number; newer?: number }>>;

/** The API double: page i, its cursor `c<i+1>` unless it's the last */
const serve = (pages: ApiPages) => {
  apiFetch.mockReset();
  let episode = 0;
  pages.forEach((page, index) => {
    apiFetch.mockResolvedValueOnce({
      items: Array.from({ length: page.items }, () => watched(++episode)),
      nextCursor: index < pages.length - 1 ? `c${index + 1}` : null,
      ...(page.newer === undefined ? {} : { newer: page.newer }),
    });
  });
};

describe('history-27: a filtered page holds a watch unless the source is done', () => {
  it('reads on through empty pages until a watch, the end, or 50 reads', async () => {
    await fc.assert(
      fc.asyncProperty(
        apiPagesArb,
        fc.option(fc.constantFrom(...WATCH_SOURCES), { nil: undefined }),
        async (pages, from) => {
          serve(pages);
          const page = await loadHistoryPage({
            accessToken: 't',
            from,
            limit: 100,
            userId: 'u1',
          });
          const reads = apiFetch.mock.calls.length;
          // the oracle: where the reads stop
          const firstWithItems = pages.findIndex((each) => each.items > 0);
          const expectedReads = !from
            ? 1
            : Math.min(
                firstWithItems === -1 ? pages.length : firstWithItems + 1,
                pages.length,
                FILTERED_READS,
              );
          expect(reads).toBe(expectedReads);
          expect(page.items).toHaveLength(pages[expectedReads - 1]?.items ?? 0);
          // the list goes on from the last read's cursor, none after the last page
          expect(page.nextCursor).toBe(
            reads < pages.length ? `c${reads}` : null,
          );
          if (from && page.items.length === 0 && page.nextCursor !== null) {
            expect(reads).toBe(FILTERED_READS);
          }
          // each read goes on from the last one's cursor
          apiFetch.mock.calls.forEach(([, options], index) => {
            const { query } = options as { query: Record<string, unknown> };
            expect(query.cursor).toBe(index === 0 ? undefined : `c${index}`);
            expect(query.from).toBe(from);
          });
          // history-26: `newer` only from the first read
          expect(page.newer).toBe(pages[0]?.newer);
        },
      ),
    );
  });
});
