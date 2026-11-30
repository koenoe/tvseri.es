import fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import { CONNECTION_SERVICES, syncTagPrefix } from './connection-service';

fc.configureGlobal({ numRuns: 300, seed: 20261130 });

describe('sync tags (property)', () => {
  it('credit every tag to its own service only', () => {
    fc.assert(
      fc.property(
        fc.constantFrom(...CONNECTION_SERVICES),
        fc.constantFrom(...CONNECTION_SERVICES),
        fc.string({ maxLength: 40 }),
        (service, other, id) => {
          const tag = `${syncTagPrefix(service)}${id}`;
          expect(tag.startsWith(syncTagPrefix(other))).toBe(service === other);
        },
      ),
    );
  });
});
