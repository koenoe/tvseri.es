import {
  LIBRARY_SHELVES,
  LIBRARY_SORTS,
  type LibraryShelf,
  type LibrarySort,
} from '@tvseri.es/schemas';
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import { isOnShelf, type LibraryEntry, shelfCounts } from './entry';
import { queryShelf, type ShelfQuery } from './shelf';
import { matchesFind } from './title';

const RUNS = { numRuns: 300, seed: 20261130 } as const;

/** Titles that tie under the A–Z rules: articles, accents, case, digits */
const TITLES = [
  'The Bear',
  'Bear',
  'bear',
  'Béar',
  'A Bear',
  '11.22.63',
  '2 Broke Girls',
  'Élite',
  'elite',
  '進撃の巨人',
  'The',
  '...Zoo',
] as const;

/** Few dates, so the date sorts tie often */
const date = fc.option(fc.constantFrom(0, 10, 20, 30), { nil: null });

const entryArb = (id: number): fc.Arbitrary<LibraryEntry> =>
  fc.record({
    activeAt: date,
    favouriteAt: date,
    finishedAt: date,
    id: fc.constant(id),
    posterPath: fc.constant(null),
    slug: fc.constant(`s${id}`),
    snoozedAt: date,
    snoozedUntil: fc.constant(null),
    stoppedAt: date,
    title: fc.constantFrom(...TITLES),
    upToDateAt: date,
    watchlistAt: date,
  });

const libraryArb = fc
  .uniqueArray(fc.integer({ max: 60, min: 1 }), { maxLength: 14 })
  .chain((ids) => fc.tuple(...ids.map(entryArb)));

const queryArb = (
  entries: ReadonlyArray<LibraryEntry>,
): fc.Arbitrary<ShelfQuery> =>
  fc.constantFrom(...LIBRARY_SHELVES).chain((shelf) =>
    fc.record({
      limit: fc.integer({ max: 5, min: 1 }),
      owner: fc.constant(true),
      progress: fc
        .array(
          fc.tuple(
            fc.constantFrom(0, ...entries.map((entry) => entry.id)),
            fc.constantFrom(0, 0.25, 0.5),
          ),
        )
        .map((pairs) => new Map(pairs)),
      q: fc.constantFrom(undefined, '', 'bear', 'the b', 'el', '1'),
      shelf: fc.constant(shelf),
      sort: fc.constantFrom(
        ...(LIBRARY_SORTS[shelf] as ReadonlyArray<LibrarySort>),
      ),
    }),
  );

const scenario = libraryArb.chain((entries) =>
  fc.tuple(fc.constant(entries), queryArb(entries)),
);

/** The ids on the shelf matching find, by the shelf rule alone (no paging) */
const expectedIds = (
  entries: ReadonlyArray<LibraryEntry>,
  query: Pick<ShelfQuery, 'shelf' | 'q'>,
) =>
  entries
    .filter(
      (entry) =>
        isOnShelf(entry, query.shelf) &&
        (!query.q || matchesFind(entry.title, query.q)),
    )
    .map((entry) => entry.id)
    .sort((a, b) => a - b);

const ids = (items: ReadonlyArray<LibraryEntry>) => items.map(({ id }) => id);

/** Follows nextCursor from the first page to the end */
const walkForward = (
  entries: ReadonlyArray<LibraryEntry>,
  query: ShelfQuery,
) => {
  const pages: Array<ReturnType<typeof queryShelf>> = [];
  let cursor: string | undefined;
  for (let guard = 0; guard < 100; guard += 1) {
    const page = queryShelf(entries, { ...query, cursor });
    pages.push(page);
    if (!page.nextCursor) {
      return pages;
    }
    cursor = page.nextCursor;
  }
  throw new Error('the walk never ended');
};

describe('seek pagination over any shelf and sort (library-1)', () => {
  it('following the next cursor reads every show on the shelf once, in the order of one unpaged read', () => {
    fc.assert(
      fc.property(scenario, ([entries, query]) => {
        const pages = walkForward(entries, query);
        const walked = pages.flatMap((page) => ids(page.items));
        const whole = queryShelf(entries, { ...query, limit: 1000 });

        expect(walked).toEqual(ids(whole.items));
        expect([...walked].sort((a, b) => a - b)).toEqual(
          expectedIds(entries, query),
        );
        let above = 0;
        for (const page of pages) {
          expect(page.items.length).toBeLessThanOrEqual(query.limit);
          expect(page.total).toBe(whole.total);
          expect(page.before).toBe(above);
          expect(page.prevCursor === null).toBe(
            above === 0 || page.items.length === 0,
          );
          above += page.items.length;
        }
      }),
      RUNS,
    );
  });

  it('following the previous cursor back from the last page reads the same shows in the same order', () => {
    fc.assert(
      fc.property(scenario, ([entries, query]) => {
        const forward = walkForward(entries, query);
        const back: number[][] = [];
        let page = forward.at(-1)!;
        back.unshift(ids(page.items));
        for (let guard = 0; page.prevCursor && guard < 100; guard += 1) {
          page = queryShelf(entries, { ...query, before: page.prevCursor });
          expect(page.items.length).toBeLessThanOrEqual(query.limit);
          back.unshift(ids(page.items));
        }
        expect(page.prevCursor).toBeNull();
        expect(page.before).toBe(0);
        expect(back.flat()).toEqual(forward.flatMap((each) => ids(each.items)));
      }),
      RUNS,
    );
  });

  it('a show added or removed between two reads never repeats or skips one that stayed', () => {
    const withChange = scenario.chain(([entries, query]) =>
      fc.tuple(
        fc.constant(entries),
        fc.constant(query),
        // after which page read the library changes
        fc.nat({ max: 4 }),
        fc.oneof(
          fc.record({
            at: fc.nat(),
            kind: fc.constant('remove' as const),
          }),
          fc.record({
            entry: entryArb(1000),
            kind: fc.constant('add' as const),
          }),
        ),
      ),
    );
    fc.assert(
      fc.property(withChange, ([entries, query, after, change]) => {
        let library = entries;
        let changedId: number | null = null;
        const walked: number[] = [];
        let cursor: string | undefined;
        for (let read = 0; read < 100; read += 1) {
          const page = queryShelf(library, { ...query, cursor });
          walked.push(...ids(page.items));
          if (read === after) {
            if (change.kind === 'add') {
              library = [...library, change.entry];
              changedId = change.entry.id;
            } else if (library.length > 0) {
              const gone = library[change.at % library.length]!;
              library = library.filter((entry) => entry !== gone);
              changedId = gone.id;
            }
          }
          if (!page.nextCursor) {
            break;
          }
          cursor = page.nextCursor;
        }
        expect(new Set(walked).size).toBe(walked.length);
        const stayed = expectedIds(entries, query).filter(
          (id) => id !== changedId,
        );
        for (const id of stayed) {
          expect(walked).toContain(id);
        }
      }),
      RUNS,
    );
  });
});

describe('shelf counts (library-2)', () => {
  it('a shelf’s count is the total its owner pages through', () => {
    fc.assert(
      fc.property(
        libraryArb,
        fc.constantFrom(...LIBRARY_SHELVES),
        (entries, shelf: LibraryShelf) => {
          const counts = shelfCounts(entries);
          for (const sort of LIBRARY_SORTS[shelf]) {
            expect(
              queryShelf(entries, { limit: 3, owner: true, shelf, sort }).total,
            ).toBe(counts[shelf]);
          }
        },
      ),
      RUNS,
    );
  });
});
