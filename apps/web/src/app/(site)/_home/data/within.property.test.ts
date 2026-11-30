import fc from 'fast-check';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { within } from './within';

const RUNS = { numRuns: 200, seed: 20261130 } as const;

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
});

/** A read that answers, fails or never settles, after some milliseconds */
type Read =
  | Readonly<{ after: number; kind: 'answers'; value: number }>
  | Readonly<{ after: number; kind: 'fails' }>
  | Readonly<{ kind: 'never' }>;

const after = fc.integer({ max: 5000, min: 0 });
const aRead: fc.Arbitrary<Read> = fc.oneof(
  fc.record({ after, kind: fc.constant('answers'), value: fc.integer() }),
  fc.record({ after, kind: fc.constant('fails') }),
  fc.constant({ kind: 'never' } as const),
);

const started = (read: Read): Promise<number> =>
  read.kind === 'never'
    ? new Promise(() => {})
    : new Promise((resolve, reject) => {
        setTimeout(
          () =>
            read.kind === 'answers'
              ? resolve(read.value)
              : reject(new Error('read failed')),
          read.after,
        );
      });

describe('within (properties, home-14)', () => {
  it('never rejects: the read when it answers in time, else the fallback', async () => {
    await fc.assert(
      fc.asyncProperty(
        aRead,
        fc.integer({ max: 5000, min: 1 }),
        fc.integer(),
        async (read, ms, fallback) => {
          // a read and the wait ending on the same tick: no claim either way
          fc.pre(read.kind === 'never' || read.after !== ms);
          const answer = within(started(read), ms, fallback);
          let settled = 0;
          const outcome = answer.then(
            (value) => {
              settled++;
              return value;
            },
            () => 'rejected' as const,
          );
          await vi.advanceTimersByTimeAsync(5001);
          const expected =
            read.kind === 'answers' && read.after < ms ? read.value : fallback;
          await expect(outcome).resolves.toBe(expected);
          expect(settled).toBe(1);
          vi.clearAllTimers();
        },
      ),
      RUNS,
    );
  });
});
