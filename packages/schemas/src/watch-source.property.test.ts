import fc from 'fast-check';
import * as v from 'valibot';
import { describe, expect, it } from 'vitest';

import { CONNECTION_SERVICES, syncTagPrefix } from './connection-service';
import {
  PLEX_PROVIDER_NAME,
  serviceOfSource,
  WATCH_SOURCES,
  type WatchSource,
  WatchSourceSchema,
  watchSourceOf,
} from './watch-source';

fc.configureGlobal({ numRuns: 300, seed: 20261130 });

const UUID = /^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/iu;
const isUuidOrSyncTag = (value: string) =>
  UUID.test(value) ||
  CONNECTION_SERVICES.some((service) =>
    UUID.test(value.slice(syncTagPrefix(service).length)),
  );

const validSource = fc.constantFrom(...WATCH_SOURCES);
/** A stored `source` that isn't one: missing, a typo, another type */
const invalidSource = fc.oneof(
  fc.constant(undefined),
  fc.constant(null),
  fc.string().filter((value) => !WATCH_SOURCES.includes(value as WatchSource)),
  fc.integer(),
  fc.constant('Here'),
  fc
    .anything()
    .filter((value) => !WATCH_SOURCES.includes(value as WatchSource)),
);
const service = fc.constantFrom(...CONNECTION_SERVICES);
const syncTag = fc
  .tuple(service, fc.uuid())
  .map(([name, id]) => `${syncTagPrefix(name)}${id}`);
/** An import id that is neither a UUID nor a whole sync tag */
const strayImportId = fc
  .oneof(
    fc.string({ minLength: 1 }),
    service.map((name) => `${syncTagPrefix(name)}not-a-uuid`),
    // A sync tag whose id is cut short, or has more after it
    fc
      .tuple(service, fc.uuid(), fc.integer({ max: 35, min: 0 }))
      .map(([name, id, cut]) => `${syncTagPrefix(name)}${id.slice(0, cut)}`),
    fc
      .tuple(service, fc.uuid(), fc.string({ minLength: 1 }))
      .map(([name, id, tail]) => `${syncTagPrefix(name)}${id}${tail}`),
    fc.uuid().map((id) => `${id}x`),
  )
  .filter((value) => !isUuidOrSyncTag(value));
const noImportId = fc.constantFrom(undefined, null, '');
const anyImportId = fc.oneof(noImportId, syncTag, fc.uuid(), strayImportId);
/** Plex exactly, and the spellings that must not read as it */
const provider = fc.oneof(
  fc.constant(PLEX_PROVIDER_NAME),
  fc.constantFrom(
    undefined,
    null,
    '',
    'Netflix',
    'BBC iPlayer',
    'plex',
    'PLEX',
    'Plex ',
  ),
  fc.string(),
);
/** Any record, any field missing */
const record = fc.record(
  {
    importId: anyImportId,
    source: fc.oneof(validSource, invalidSource),
    watchProviderName: provider,
  },
  { requiredKeys: [] },
);

describe('watchSourceOf (counters-8, history-22)', () => {
  it('is total and deterministic, and answers a source from WATCH_SOURCES or undefined', () => {
    fc.assert(
      fc.property(record, (fields) => {
        const first = watchSourceOf(fields);
        expect(watchSourceOf(fields)).toBe(first);
        expect(first === undefined || WATCH_SOURCES.includes(first)).toBe(true);
      }),
    );
  });

  it('never says here unless here is stored', () => {
    fc.assert(
      fc.property(record, (fields) => {
        if (watchSourceOf(fields) === 'here') {
          expect(fields.source).toBe('here');
        }
      }),
    );
  });

  it('a stored valid source wins over every other field', () => {
    fc.assert(
      fc.property(record, validSource, (fields, source) => {
        expect(watchSourceOf({ ...fields, source })).toBe(source);
      }),
    );
  });

  it("an older record's sync tag names its sync and that sync's service, whatever the provider", () => {
    fc.assert(
      fc.property(
        invalidSource,
        service,
        fc.uuid(),
        provider,
        (source, name, id, watchProviderName) => {
          const named = watchSourceOf({
            importId: `${syncTagPrefix(name)}${id}`,
            source,
            watchProviderName,
          });
          expect(named).toBe(`${name}-sync`);
          expect(named && serviceOfSource(named)).toBe(name);
        },
      ),
    );
  });

  it('any other UUID import id is a CSV import, whatever the provider', () => {
    fc.assert(
      fc.property(
        invalidSource,
        fc.uuid(),
        provider,
        (source, importId, watchProviderName) => {
          expect(watchSourceOf({ importId, source, watchProviderName })).toBe(
            'csv',
          );
        },
      ),
    );
  });

  it('an import id that is neither a UUID nor a whole sync tag names nothing, whatever the provider', () => {
    fc.assert(
      fc.property(
        invalidSource,
        strayImportId,
        provider,
        (source, importId, watchProviderName) => {
          expect(
            watchSourceOf({ importId, source, watchProviderName }),
          ).toBeUndefined();
        },
      ),
    );
  });

  it('with no import id, only Plex as the provider (exactly) is plex and anything else unknown, never here', () => {
    fc.assert(
      fc.property(
        invalidSource,
        noImportId,
        provider,
        (source, importId, watchProviderName) => {
          expect(watchSourceOf({ importId, source, watchProviderName })).toBe(
            watchProviderName === PLEX_PROVIDER_NAME ? 'plex' : undefined,
          );
        },
      ),
    );
  });
});

describe('WATCH_SOURCES (counters-8)', () => {
  it('has no duplicates and holds no `none` (the counters add it as a bucket)', () => {
    expect(new Set(WATCH_SOURCES).size).toBe(WATCH_SOURCES.length);
    expect(WATCH_SOURCES).not.toContain('none');
  });
});

describe('history-30: one schema says which sources there are', () => {
  it('accepts exactly WATCH_SOURCES', () => {
    fc.assert(
      fc.property(fc.oneof(validSource, invalidSource), (value) => {
        expect(v.is(WatchSourceSchema, value)).toBe(
          (WATCH_SOURCES as ReadonlyArray<unknown>).includes(value),
        );
      }),
    );
  });
});
