import fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import { isFirstSignIn } from './firstSignIn';

const SEED = { seed: 20261130 };

const timeArb = fc.integer({ max: 4_000_000_000_000, min: 0 });
const isoArb = timeArb.map((ms) => new Date(ms).toISOString());

describe('isFirstSignIn: properties (auth-24)', () => {
  it('is no without a start time or a readable createdAt', () => {
    fc.assert(
      fc.property(
        fc.oneof(isoArb, fc.string()),
        fc.option(timeArb, { nil: null }),
        (createdAt, startedAt) => {
          if (startedAt === null || Number.isNaN(Date.parse(createdAt))) {
            expect(isFirstSignIn(createdAt, startedAt)).toBe(false);
          }
        },
      ),
      { ...SEED, numRuns: 300 },
    );
  });

  it('is yes exactly when the account is at most a minute older than the login', () => {
    fc.assert(
      fc.property(
        timeArb,
        fc.oneof(
          fc.integer({ max: 60_001, min: -60_001 }),
          fc.integer({ max: 10_000_000, min: -10_000_000 }),
        ),
        (startedAt, offset) => {
          const createdAt = new Date(startedAt + offset).toISOString();
          expect(isFirstSignIn(createdAt, startedAt)).toBe(offset >= -60_000);
        },
      ),
      { ...SEED, numRuns: 500 },
    );
  });

  it('is monotone in createdAt: a newer account is never less new', () => {
    fc.assert(
      fc.property(timeArb, timeArb, timeArb, (startedAt, a, b) => {
        const [older, newer] = a <= b ? [a, b] : [b, a];
        const first = (ms: number) =>
          isFirstSignIn(new Date(ms).toISOString(), startedAt);
        if (first(older)) {
          expect(first(newer)).toBe(true);
        }
      }),
      { ...SEED, numRuns: 300 },
    );
  });
});
