import fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import { CONNECTION_SERVICES, syncTagPrefix } from './connection-service';
import {
  PLEX_PROVIDER_NAME,
  WATCH_SOURCES,
  type WatchSource,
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
);
const service = fc.constantFrom(...CONNECTION_SERVICES);
const syncTag = fc
  .tuple(service, fc.uuid())
  .map(([name, id]) => `${syncTagPrefix(name)}${id}`);
/** An import id that is neither a UUID nor a sync tag (a sync tag with a bad id too) */
const strayImportId = fc.oneof(
  fc.string({ minLength: 1 }).filter((value) => !isUuidOrSyncTag(value)),
  service.map((name) => `${syncTagPrefix(name)}not-a-uuid`),
);
const noImportId = fc.constantFrom(undefined, null, '');
const provider = fc.oneof(
  fc.constant(PLEX_PROVIDER_NAME),
  fc.constantFrom(undefined, null, 'Netflix', 'plex', 'BBC iPlayer'),
  fc.string(),
);
const anyImportId = fc.oneof(noImportId, syncTag, fc.uuid(), strayImportId);

describe('watchSourceOf (counters-8)', () => {
  it('is total and deterministic, and answers a source or undefined', () => {
    fc.assert(
      fc.property(
        fc.oneof(validSource, invalidSource),
        anyImportId,
        provider,
        (source, importId, watchProviderName) => {
          const fields = { importId, source, watchProviderName };
          const first = watchSourceOf(fields);
          expect(watchSourceOf(fields)).toBe(first);
          expect(first === undefined || WATCH_SOURCES.includes(first)).toBe(
            true,
          );
        },
      ),
    );
  });

  it('a stored valid source wins over every other field', () => {
    fc.assert(
      fc.property(
        validSource,
        anyImportId,
        provider,
        (source, importId, watchProviderName) => {
          expect(watchSourceOf({ importId, source, watchProviderName })).toBe(
            source,
          );
        },
      ),
    );
  });

  it("an older record's sync tag names its sync, whatever the provider", () => {
    fc.assert(
      fc.property(
        invalidSource,
        service,
        fc.uuid(),
        provider,
        (source, name, id, watchProviderName) => {
          expect(
            watchSourceOf({
              importId: `${syncTagPrefix(name)}${id}`,
              source,
              watchProviderName,
            }),
          ).toBe(`${name}-sync`);
        },
      ),
    );
  });

  it('a UUID import id is a CSV import; any other import id is unknown', () => {
    fc.assert(
      fc.property(
        invalidSource,
        fc.uuid(),
        strayImportId,
        provider,
        (source, uuid, stray, watchProviderName) => {
          expect(
            watchSourceOf({ importId: uuid, source, watchProviderName }),
          ).toBe('csv');
          expect(
            watchSourceOf({ importId: stray, source, watchProviderName }),
          ).toBeUndefined();
        },
      ),
    );
  });

  it('with no import id, Plex as the provider is plex and anything else unknown, never here', () => {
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
