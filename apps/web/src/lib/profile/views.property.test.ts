import {
  CONNECTION_SERVICES,
  PLEX_PROVIDER_NAME,
  syncTagPrefix,
  WATCH_SOURCES,
  type WatchedItem,
  watchSourceOf,
} from '@tvseri.es/schemas';
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import { toDiaryItem } from './views';

/**
 * History invariant history-10 at the item: a CSV episode links to the last
 * import exactly when it is from the owner's open one, and a diary item
 * never carries an import id.
 */

fc.configureGlobal({ numRuns: 300, seed: 20261130 });

const OPEN = '7f9c2c1e-5b8a-4d3e-9f10-2a6b8c4d5e6f';

const importIdArb = fc.option(
  fc.oneof(
    fc.constant(OPEN),
    fc.uuid(),
    fc
      .tuple(fc.constantFrom(...CONNECTION_SERVICES), fc.uuid())
      .map(([service, id]) => `${syncTagPrefix(service)}${id}`),
  ),
  { nil: undefined },
);

const itemArb = fc
  .record({
    importId: importIdArb,
    source: fc.option(fc.constantFrom(...WATCH_SOURCES), { nil: undefined }),
    watchProviderName: fc.constantFrom(PLEX_PROVIDER_NAME, 'Netflix', null),
  })
  .map(
    (fields): WatchedItem => ({
      episodeNumber: 1,
      episodeTitle: 'Pilot',
      posterImage: '',
      posterPath: '',
      runtime: 30,
      seasonNumber: 1,
      seriesId: 1,
      slug: 'one',
      title: 'One',
      userId: 'u1',
      watchedAt: 1_700_000_000_000,
      ...(fields.importId ? { importId: fields.importId } : {}),
      ...(fields.source ? { source: fields.source } : {}),
      watchProviderName: fields.watchProviderName,
    }),
  );

describe('history-10: lastImport at the item', () => {
  it('only a CSV episode from the open import links there; no import id ever', () => {
    fc.assert(
      fc.property(
        itemArb,
        fc.option(
          fc.constantFrom(OPEN, '0b9c1f9e-2f4b-4c3a-9a51-3f6f5d0c7e21'),
          {
            nil: null,
          },
        ),
        (item, openImport) => {
          const diary = toDiaryItem(item, openImport);
          expect(diary.source).toBe(watchSourceOf(item));
          expect(diary.lastImport === true).toBe(
            watchSourceOf(item) === 'csv' &&
              openImport !== null &&
              item.importId === openImport,
          );
          expect(diary).not.toHaveProperty('importId');
        },
      ),
    );
  });
});
