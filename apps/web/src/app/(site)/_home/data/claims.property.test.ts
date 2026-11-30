import fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import { type Claimed, claimChain, claimRow, type RowRule } from './claims';

const RUNS = { numRuns: 300, seed: 20261130 } as const;

/** A small id space, so claims, repeats and leave-outs meet often */
const anId = fc.integer({ max: 12, min: 0 });
const someIds = fc.uniqueArray(anId, { maxLength: 6 });

/** A candidate puts up to three shows on screen (a pair, a path); some none */
type Candidate = Readonly<{ ids: ReadonlyArray<number> }>;
const aCandidate: fc.Arbitrary<Candidate> = fc.record({
  ids: fc.array(anId, { maxLength: 3 }),
});
const candidatesArb = fc.array(aCandidate, { maxLength: 12 });

type Rule = Readonly<{
  anchors: ReadonlyArray<number>;
  exempt: boolean;
  leftOut: ReadonlyArray<number>;
  limit: number | undefined;
  min: number | undefined;
}>;

/** Every rule Home uses: min ≥ 1 (the default), with or without a limit */
const aRule: fc.Arbitrary<Rule> = fc.record({
  anchors: someIds,
  exempt: fc.boolean(),
  leftOut: someIds,
  limit: fc.option(fc.integer({ max: 8, min: 0 }), { nil: undefined }),
  min: fc.option(fc.integer({ max: 4, min: 1 }), { nil: undefined }),
});

const ruleOf = (rule: Rule): RowRule<Candidate> => {
  const leftOut = new Set(rule.leftOut);
  return {
    anchors: rule.anchors,
    exempt: rule.exempt,
    idsOf: (candidate) => candidate.ids,
    leaveOut: (id) => leftOut.has(id),
    limit: rule.limit,
    min: rule.min,
  };
};

const sorted = (ids: Iterable<number>) => [...ids].sort((a, b) => a - b);

/** Where each shown candidate sits in the list (by identity) */
const positions = (
  shown: ReadonlyArray<Candidate>,
  candidates: ReadonlyArray<Candidate>,
) => {
  let from = 0;
  return shown.map((item) => {
    const at = candidates.indexOf(item, from);
    from = at + 1;
    return at;
  });
};

const blocked = (candidate: Candidate, claimed: Claimed, rule: Rule): boolean =>
  !rule.exempt &&
  candidate.ids.some((id) => claimed.has(id) || rule.leftOut.includes(id));

describe('claimRow (properties)', () => {
  it('draws an order-kept part of its own list, never more than its limit (home-2)', () => {
    fc.assert(
      fc.property(someIds, candidatesArb, aRule, (claimed, list, rule) => {
        const { shown } = claimRow(new Set(claimed), list, ruleOf(rule));
        const at = positions(shown, list);
        expect(at.every((index) => index >= 0)).toBe(true);
        expect(at).toEqual(sorted(at));
        expect(shown.length).toBeLessThanOrEqual(rule.limit ?? Infinity);
      }),
      RUNS,
    );
  });

  it('draws nothing or at least its minimum; under it, hands the same claims on (home-3)', () => {
    fc.assert(
      fc.property(someIds, candidatesArb, aRule, (ids, list, rule) => {
        const claimed = new Set(ids);
        const row = claimRow(claimed, list, ruleOf(rule));
        if (row.shown.length === 0) {
          expect(row.claimed).toBe(claimed);
        } else {
          expect(row.shown.length).toBeGreaterThanOrEqual(rule.min ?? 1);
        }
      }),
      RUNS,
    );
  });

  it('a row that draws claims exactly what came in, its anchors and what it drew (home-4)', () => {
    fc.assert(
      fc.property(someIds, candidatesArb, aRule, (ids, list, rule) => {
        const row = claimRow(new Set(ids), list, ruleOf(rule));
        fc.pre(row.shown.length > 0);
        expect(sorted(row.claimed)).toEqual(
          sorted(
            new Set([
              ...ids,
              ...rule.anchors,
              ...row.shown.flatMap((item) => item.ids),
            ]),
          ),
        );
      }),
      RUNS,
    );
  });

  it('anchors are never a reason to skip (home-4)', () => {
    fc.assert(
      fc.property(someIds, candidatesArb, aRule, (ids, list, rule) => {
        const withAnchors = claimRow(new Set(ids), list, ruleOf(rule));
        const without = claimRow(
          new Set(ids),
          list,
          ruleOf({ ...rule, anchors: [] }),
        );
        expect(withAnchors.shown).toEqual(without.shown);
      }),
      RUNS,
    );
  });

  it('an exempt row ignores what is claimed and left out (home-4)', () => {
    fc.assert(
      fc.property(someIds, candidatesArb, aRule, (ids, list, rule) => {
        const exempt = { ...rule, exempt: true };
        const free = { ...exempt, leftOut: [] };
        expect(claimRow(new Set(ids), list, ruleOf(exempt)).shown).toEqual(
          claimRow(new Set(), list, ruleOf(free)).shown,
        );
      }),
      RUNS,
    );
  });

  it('within a row, drops only a candidate whose every show it already drew (home-5)', () => {
    fc.assert(
      fc.property(someIds, candidatesArb, aRule, (ids, list, rule) => {
        const { shown } = claimRow(new Set(ids), list, ruleOf(rule));
        shown.forEach((item, index) => {
          const before = new Set(shown.slice(0, index).flatMap((s) => s.ids));
          const repeat =
            item.ids.length > 0 && item.ids.every((id) => before.has(id));
          expect(repeat).toBe(false);
        });
      }),
      RUNS,
    );
  });

  it('leaves out before counting and fills to its limit from further down (home-6, the count rule of home-18)', () => {
    fc.assert(
      fc.property(someIds, candidatesArb, aRule, (ids, list, rule) => {
        const claimed = new Set(ids);
        const { shown } = claimRow(claimed, list, ruleOf(rule));
        if (!rule.exempt) {
          for (const item of shown) {
            expect(item.ids.some((id) => rule.leftOut.includes(id))).toBe(
              false,
            );
          }
        }
        // short of its limit (and drawn), every candidate it passed over was
        // claimed, left out or a repeat: nothing drawable is left behind
        fc.pre(shown.length > 0 && shown.length < (rule.limit ?? Infinity));
        const drawn = new Set(shown.flatMap((item) => item.ids));
        for (const item of list) {
          if (shown.includes(item)) {
            continue;
          }
          const repeat =
            item.ids.length > 0 && item.ids.every((id) => drawn.has(id));
          expect(blocked(item, claimed, rule) || repeat).toBe(true);
        }
      }),
      RUNS,
    );
  });

  it('a candidate with no shows is never a repeat (home-5)', () => {
    fc.assert(
      fc.property(fc.integer({ max: 6, min: 1 }), (count) => {
        const list = Array.from({ length: count }, () => ({ ids: [] }));
        expect(
          claimRow(new Set(), list, { idsOf: (c) => c.ids }).shown,
        ).toHaveLength(count);
      }),
      RUNS,
    );
  });
});

/** What each row of the chain reads: a list, a failure, or nothing ever */
type Source =
  | Readonly<{ kind: 'list'; list: ReadonlyArray<Candidate> }>
  | Readonly<{ kind: 'fails' }>
  | Readonly<{ kind: 'never' }>;

const aSource: fc.Arbitrary<Source> = fc.oneof(
  {
    arbitrary: fc.record({ kind: fc.constant('list'), list: candidatesArb }),
    weight: 4,
  },
  { arbitrary: fc.constant({ kind: 'fails' } as const), weight: 1 },
  { arbitrary: fc.constant({ kind: 'never' } as const), weight: 1 },
);

const step =
  (rule: Rule) => (list: ReadonlyArray<Candidate>, claimed: Claimed) =>
    claimRow(claimed, list, ruleOf(rule));

/** The chain's rows one after another, synchronously: what each must draw */
const fold = (rows: ReadonlyArray<readonly [Source, Rule]>) => {
  let claimed: Claimed = new Set();
  const expected: Array<ReadonlyArray<Candidate> | 'rejects' | 'pending'> = [];
  let pending = false;
  for (const [source, rule] of rows) {
    // a failed read rejects its row at once, whatever the rows above do
    if (source.kind === 'fails') {
      expected.push('rejects');
      continue;
    }
    // a read that never answers holds its row and every row below it
    if (pending || source.kind === 'never') {
      pending = true;
      expected.push('pending');
      continue;
    }
    const row = step(rule)(source.list, claimed);
    claimed = row.claimed;
    expected.push(row.shown);
  }
  return expected;
};

const settled = <T>(promise: Promise<T>) =>
  promise.then(
    (value) => ({ value }),
    () => 'rejects' as const,
  );

describe('claimChain (properties, home-7)', () => {
  it('settles each row from its own read and the rows above, in any order the reads answer; a failed row claims nothing and fails nothing below', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.array(fc.tuple(aSource, aRule), { maxLength: 6, minLength: 1 }),
        fc.scheduler(),
        async (rows, s) => {
          const chain = claimChain();
          const outcomes: Array<
            ReadonlyArray<Candidate> | 'rejects' | 'pending'
          > = rows.map(() => 'pending');
          const shown = rows.map(([source, rule], index) => {
            const read: Promise<ReadonlyArray<Candidate>> =
              source.kind === 'never'
                ? new Promise(() => {})
                : source.kind === 'fails'
                  ? s
                      .schedule(Promise.resolve(), `row ${index} fails`)
                      .then(() => {
                        throw new Error(`row ${index}`);
                      })
                  : s.schedule(Promise.resolve(source.list), `row ${index}`);
            const row = chain.row(read, step(rule));
            row.then(
              (value) => {
                outcomes[index] = value;
              },
              () => {
                outcomes[index] = 'rejects';
              },
            );
            return row;
          });
          await s.waitAll();
          // let the chain's own then()s run after the last read
          await Promise.resolve();
          await new Promise((resolve) => setTimeout(resolve, 0));
          expect(outcomes).toEqual(fold(rows));
          expect(shown).toHaveLength(rows.length);
        },
      ),
      { ...RUNS, numRuns: 150 },
    );
  });

  it('a failed row nobody awaits never becomes an unhandled rejection', async () => {
    const unhandled: unknown[] = [];
    const listen = (reason: unknown) => unhandled.push(reason);
    process.on('unhandledRejection', listen);
    try {
      await fc.assert(
        fc.asyncProperty(fc.integer({ max: 4, min: 1 }), async (failing) => {
          const chain = claimChain();
          for (let index = 0; index < failing; index++) {
            chain.row(
              Promise.reject(new Error('read failed')),
              step({
                anchors: [],
                exempt: false,
                leftOut: [],
                limit: undefined,
                min: undefined,
              }),
            );
          }
          await new Promise((resolve) => setTimeout(resolve, 0));
        }),
        { ...RUNS, numRuns: 20 },
      );
      await new Promise((resolve) => setTimeout(resolve, 0));
      expect(unhandled).toEqual([]);
    } finally {
      process.off('unhandledRejection', listen);
    }
  });

  it('a row waits only for the rows above it: a later read that never answers holds nothing above it', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.array(fc.tuple(candidatesArb, aRule), {
          maxLength: 5,
          minLength: 1,
        }),
        async (rows) => {
          const chain = claimChain();
          const above = rows.map(([list, rule]) =>
            settled(chain.row(Promise.resolve(list), step(rule))),
          );
          chain.row(
            new Promise<ReadonlyArray<Candidate>>(() => {}),
            step(rows[0]![1]),
          );
          const results = await Promise.all(above);
          expect(results.every((result) => result !== 'rejects')).toBe(true);
        },
      ),
      { ...RUNS, numRuns: 100 },
    );
  });
});
