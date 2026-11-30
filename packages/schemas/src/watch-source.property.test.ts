import fc from 'fast-check';
import * as v from 'valibot';
import { describe, expect, it } from 'vitest';

import { CONNECTION_SERVICES, syncTagPrefix } from './connection-service';
import {
  ImportIdSchema,
  PLEX_PROVIDER_NAME,
  serviceOfSource,
  WATCH_SOURCES,
  WatchSourceSchema,
  watchSourceOf,
} from './watch-source';

/**
 * `watchSourceOf` over any record (History invariants history-22 and the
 * schema half of history-30).
 */

fc.configureGlobal({ numRuns: 300, seed: 20261130 });

const serviceArb = fc.constantFrom(...CONNECTION_SERVICES);
const sourceArb = fc.constantFrom(...WATCH_SOURCES);

/** Import ids as they come: UUIDs, sync tags (valid or not), anything */
const importIdArb = fc.oneof(
  fc.uuid(),
  fc
    .tuple(serviceArb, fc.uuid())
    .map(([service, id]) => `${syncTagPrefix(service)}${id}`),
  fc
    .tuple(serviceArb, fc.string())
    .map(([service, tail]) => `${syncTagPrefix(service)}${tail}`),
  fc.string(),
  fc.constant(''),
  fc.constant(null),
  fc.constant(undefined),
);

const recordArb = fc.record(
  {
    importId: importIdArb,
    source: fc.oneof(sourceArb, fc.string(), fc.anything()),
    watchProviderName: fc.oneof(
      fc.constant(PLEX_PROVIDER_NAME),
      fc.constant('Netflix'),
      fc.string(),
      fc.constant(null),
    ),
  },
  { requiredKeys: [] },
);

describe('history-22: watchSourceOf is total and conservative', () => {
  it('gives a source from WATCH_SOURCES, or undefined', () => {
    fc.assert(
      fc.property(recordArb, (record) => {
        const source = watchSourceOf(record);
        expect(source === undefined || WATCH_SOURCES.includes(source)).toBe(
          true,
        );
      }),
    );
  });

  it('never says here unless here is stored', () => {
    fc.assert(
      fc.property(recordArb, (record) => {
        if (watchSourceOf(record) === 'here') {
          expect(record.source).toBe('here');
        }
      }),
    );
  });

  it('a valid stored source always wins', () => {
    fc.assert(
      fc.property(recordArb, sourceArb, (record, stored) => {
        expect(watchSourceOf({ ...record, source: stored })).toBe(stored);
      }),
    );
  });

  it('a sync tag names its own service', () => {
    fc.assert(
      fc.property(
        serviceArb,
        fc.uuid(),
        fc.option(fc.string(), { nil: undefined }),
        (service, id, watchProviderName) => {
          const source = watchSourceOf({
            importId: `${syncTagPrefix(service)}${id}`,
            watchProviderName,
          });
          expect(source && serviceOfSource(source)).toBe(service);
        },
      ),
    );
  });

  const providerArb = fc.oneof(
    fc.constant(PLEX_PROVIDER_NAME),
    fc.constantFrom('plex', 'PLEX', 'Plex ', 'Netflix', ''),
    fc.string(),
    fc.constant(null),
    fc.constant(undefined),
  );

  it('any other UUID is a CSV import, whatever the provider', () => {
    fc.assert(
      fc.property(fc.uuid(), providerArb, (importId, watchProviderName) => {
        expect(watchSourceOf({ importId, watchProviderName })).toBe('csv');
      }),
    );
  });

  it('an import id that is neither a UUID nor a whole sync tag names nothing, whatever the provider', () => {
    const malformedArb = fc.oneof(
      fc.string({ minLength: 1 }),
      // a sync tag whose id is not a UUID: cut short, or with more after it
      fc
        .tuple(serviceArb, fc.uuid(), fc.integer({ max: 35, min: 0 }))
        .map(
          ([service, id, cut]) =>
            `${syncTagPrefix(service)}${id.slice(0, cut)}`,
        ),
      fc
        .tuple(serviceArb, fc.uuid(), fc.string({ minLength: 1 }))
        .map(([service, id, tail]) => `${syncTagPrefix(service)}${id}${tail}`),
      fc.uuid().map((id) => `${id}x`),
    );
    fc.assert(
      fc.property(malformedArb, providerArb, (importId, watchProviderName) => {
        fc.pre(!v.is(ImportIdSchema, importId));
        expect(watchSourceOf({ importId, watchProviderName })).toBeUndefined();
      }),
    );
  });

  it('with no import id, only Plex as the provider (exactly) names Plex', () => {
    fc.assert(
      fc.property(
        providerArb,
        fc.constantFrom(null, undefined, ''),
        (watchProviderName, importId) => {
          expect(watchSourceOf({ importId, watchProviderName })).toBe(
            watchProviderName === PLEX_PROVIDER_NAME ? 'plex' : undefined,
          );
        },
      ),
    );
  });
});

describe('history-30: one schema says which sources there are', () => {
  it('accepts exactly WATCH_SOURCES', () => {
    fc.assert(
      fc.property(fc.oneof(sourceArb, fc.string(), fc.anything()), (value) => {
        expect(v.is(WatchSourceSchema, value)).toBe(
          (WATCH_SOURCES as ReadonlyArray<unknown>).includes(value),
        );
      }),
    );
  });
});
