import fc from 'fast-check';
import { describe, expect, it, vi } from 'vitest';

import { createRefreshProperties } from './refresh';

const SEED = { seed: 20261130 };

const roleArb = fc.constantFrom('user', 'admin');

/** What the user lookup does: finds a role, finds nobody, or fails */
const lookupArb = fc.oneof(
  roleArb.map((role) => ({ kind: 'found' as const, role })),
  fc.constantFrom({ kind: 'null' as const }, { kind: 'undefined' as const }),
  fc.constant({ kind: 'throws' as const }),
);

const propertiesArb = fc.record(
  {
    email: fc.emailAddress(),
    id: fc.oneof(fc.string(), fc.integer(), fc.constant(null)),
    role: fc.oneof(roleArb, fc.string(), fc.constant(undefined)),
  },
  { requiredKeys: [] },
);

describe('createRefreshProperties: properties (auth-29)', () => {
  it('only ever changes the role, and only for a found user whose role changed; it never throws', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    await fc.assert(
      fc.asyncProperty(
        fc.oneof(fc.constant('user'), fc.string()),
        propertiesArb,
        lookupArb,
        async (type, properties, lookup) => {
          const find = vi.fn(async () => {
            if (lookup.kind === 'throws') {
              throw new Error('throttled');
            }
            return lookup.kind === 'found'
              ? { role: lookup.role }
              : lookup.kind === 'null'
                ? null
                : undefined;
          });

          const result = await createRefreshProperties(find)({
            properties,
            type,
          });

          const changes =
            type === 'user' &&
            typeof properties.id === 'string' &&
            lookup.kind === 'found' &&
            lookup.role !== properties.role;
          if (changes && lookup.kind === 'found') {
            expect(result).toEqual({ ...properties, role: lookup.role });
          } else {
            expect(result).toBeUndefined();
          }
          // looked up only for a user token with an id
          expect(find.mock.calls.length).toBe(
            type === 'user' && typeof properties.id === 'string' ? 1 : 0,
          );
        },
      ),
      { ...SEED, numRuns: 300 },
    );
  });
});
