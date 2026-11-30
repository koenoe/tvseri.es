import fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import { CONNECTION_SERVICES, syncTagPrefix } from './connection-service';
import { isSyncTag, watchSourceOf } from './watch-source';

fc.configureGlobal({ numRuns: 300, seed: 20261130 });

describe('sync tags (property)', () => {
  it('keep the stored format, and read back as their own service’s sync only', () => {
    fc.assert(
      fc.property(
        fc.constantFrom(...CONNECTION_SERVICES),
        fc.constantFrom(...CONNECTION_SERVICES),
        fc.uuid(),
        fc.string({ maxLength: 40 }),
        (service, other, id, any) => {
          // Stored tags keep the format they were written with
          expect(`${syncTagPrefix(service)}${id}`).toBe(
            `${service}-sync:${id}`,
          );
          const tag = `${syncTagPrefix(service)}${id}`;
          expect(tag.startsWith(syncTagPrefix(other))).toBe(service === other);
          expect(
            `${syncTagPrefix(service)}${any}`.startsWith(syncTagPrefix(other)),
          ).toBe(service === other);
          expect(isSyncTag(tag)).toBe(true);
          expect(watchSourceOf({ importId: tag })).toBe(`${service}-sync`);
        },
      ),
    );
  });
});
