import type { Overview } from '@tvseri.es/schemas';
import fc from 'fast-check';

/*
 * Overviews with any number of rows of any kind in each block: only what the
 * lanes read of a row (`ownerLaneBlocks`) is given.
 */

const title = fc.string({ maxLength: 40, minLength: 1 });
const rows = <T>(row: fc.Arbitrary<T>) => fc.array(row, { maxLength: 6 });

/** A row of which only these fields are read */
const partial = <T>(row: unknown) => row as T;

const none = fc.constant({});

export const overviewArb: fc.Arbitrary<Overview> = fc
  .record({
    almostDone: fc.record({
      closest: fc.option(fc.record({ title })),
      items: rows(none),
    }),
    catchingUp: rows(fc.record({ runway: fc.option(none) })),
    comingUp: rows(fc.record({ title })),
    heldLater: rows(none),
    ledger: fc.option(
      fc.record({
        missingCount: fc.integer({ max: 40, min: 1 }),
        seasonCount: fc.integer({ max: 60, min: 1 }),
      }),
    ),
    outNow: rows(
      fc.record({ kind: fc.constantFrom('episode', 'season-complete') }),
    ),
    paused: rows(none),
    upNext: rows(none),
    waitingFor: fc.record({
      items: rows(fc.record({ state: fc.constantFrom('dated', 'renewed') })),
    }),
  })
  .map((overview) => partial<Overview>(overview));
