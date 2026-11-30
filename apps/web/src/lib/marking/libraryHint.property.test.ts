import type { LibraryIds } from '@tvseri.es/schemas';
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import { toLibraryHint } from './libraryHint';
import { isNewToViewer } from './librarySets';

fc.configureGlobal({ numRuns: 300, seed: 20261130 });

const list = (max: number) =>
  fc.uniqueArray(fc.integer({ max, min: 1 }), { maxLength: 8 });

const library = (max: number): fc.Arbitrary<LibraryIds> =>
  fc.record(
    {
      favorites: list(max),
      inProgress: list(max),
      started: list(max),
      watched: list(max),
      watchlist: list(max),
    },
    { requiredKeys: ['favorites', 'inProgress', 'watched', 'watchlist'] },
  );

const hintIds = (hint: string) =>
  (JSON.parse(hint) as { ids: ReadonlyArray<number> }).ids;

describe('the library hint (marking-37)', () => {
  it('holds every show with history: finished, in progress or started at all', () => {
    fc.assert(
      fc.property(library(40), (ids) => {
        const held = hintIds(toLibraryHint('koen', ids));
        expect(new Set(held).size).toBe(held.length);
        for (const id of [
          ...ids.watched,
          ...ids.inProgress,
          ...(ids.started ?? []),
        ]) {
          expect(held).toContain(id);
        }
        // a show on the watchlist or in favourites only is no history
        for (const id of held) {
          expect(
            ids.watched.includes(id) ||
              ids.inProgress.includes(id) ||
              (ids.started ?? []).includes(id),
          ).toBe(true);
        }
      }),
    );
  });

  it('past 5000 shows keeps the most recent 5000', () => {
    fc.assert(
      fc.property(fc.integer({ max: 6000, min: 4990 }), (count) => {
        const started = Array.from({ length: count }, (_, i) => i + 1);
        const held = hintIds(
          toLibraryHint('koen', {
            favorites: [],
            inProgress: [],
            started,
            watched: [],
            watchlist: [],
          }),
        );
        expect(held).toEqual(started.slice(-5000));
      }),
      { numRuns: 10 },
    );
  });
});

describe('isNewToViewer (marking-37)', () => {
  it('leaves out every show in any of the viewer’s lists', () => {
    fc.assert(
      fc.property(library(12), fc.integer({ max: 12, min: 1 }), (ids, id) => {
        const listed =
          ids.favorites.includes(id) ||
          ids.inProgress.includes(id) ||
          ids.watched.includes(id) ||
          ids.watchlist.includes(id);
        expect(isNewToViewer(ids, id)).toBe(!listed);
      }),
    );
  });
});
