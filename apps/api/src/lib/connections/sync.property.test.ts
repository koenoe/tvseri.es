import fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import type { StoredSync } from '@/lib/db/connections';

import { readPastOf, withAnswered, withBusy } from './sync';

fc.configureGlobal({ numRuns: 200, seed: 20261130 });

/** What can happen to the busy list: a page's busy titles, its answered ones, or the next run */
type Step =
  | Readonly<{ busy: ReadonlyArray<string> }>
  | Readonly<{ answered: ReadonlyArray<string> }>
  | Readonly<{ nextRun: true }>;

/** Few titles, so they come back; enough of them to pass the 20 kept */
const titleArb = fc.integer({ max: 29, min: 0 }).map((n) => `title-${n}`);
const stepArb: fc.Arbitrary<Step> = fc.oneof(
  {
    arbitrary: fc.record({ busy: fc.array(titleArb, { maxLength: 10 }) }),
    weight: 4,
  },
  {
    arbitrary: fc.record({ answered: fc.array(titleArb, { maxLength: 2 }) }),
    weight: 1,
  },
  { arbitrary: fc.constant({ nextRun: true as const }), weight: 2 },
);

const START: StoredSync = {
  chainId: 'run-0',
  error: null,
  films: 0,
  finishedAt: null,
  heartbeatAt: 0,
  invalid: 0,
  newest: null,
  notThisShow: 0,
  page: 0,
  requestedAt: 0,
  runId: 'run-0',
  skipped: 0,
  state: 'running',
  stopBefore: null,
  strikes: 0,
  unresolved: 0,
  unresolvedOverflow: 0,
  written: 0,
};

/**
 * The model: per title, the runs it was busy on since it last answered (or
 * fell off the list), and the list's order by its latest busy report
 */
type Model = Readonly<{
  order: ReadonlyArray<string>;
  runs: ReadonlyMap<string, ReadonlySet<string>>;
}>;

const modelBusy = (
  model: Model,
  runId: string,
  keys: ReadonlyArray<string>,
) => {
  const runs = new Map(model.runs);
  let order = [...model.order];
  for (const key of keys) {
    runs.set(key, new Set([...(runs.get(key) ?? []), runId]));
    order = [key, ...order.filter((other) => other !== key)];
  }
  for (const gone of order.slice(20)) {
    runs.delete(gone);
  }
  return { order: order.slice(0, 20), runs };
};

const modelAnswered = (model: Model, keys: ReadonlyArray<string>): Model => {
  const runs = new Map(model.runs);
  for (const key of keys) {
    runs.delete(key);
  }
  return { order: model.order.filter((key) => !keys.includes(key)), runs };
};

describe('the busy titles (property)', () => {
  it('count each run once, read past only after three earlier runs, forget a title that answers, keep the 20 newest', () => {
    fc.assert(
      fc.property(fc.array(stepArb, { maxLength: 40 }), (steps) => {
        let sync = START;
        let run = 0;
        let model: Model = { order: [], runs: new Map() };
        for (const step of steps) {
          if ('nextRun' in step) {
            run += 1;
            sync = { ...sync, runId: `run-${run}` };
          } else if ('busy' in step) {
            const before = new Map(
              (sync.busy ?? []).map((entry) => [entry.key, entry]),
            );
            sync = withBusy(sync, step.busy);
            model = modelBusy(model, sync.runId, step.busy);
            for (const entry of sync.busy ?? []) {
              const was = before.get(entry.key);
              // Up by at most one, and not at all on a run it already counted
              expect(entry.runs).toBeLessThanOrEqual((was?.runs ?? 0) + 1);
              if (was?.runId === sync.runId) {
                expect(entry.runs).toBe(was.runs);
              }
            }
          } else {
            sync = withAnswered(sync, step.answered);
            model = modelAnswered(model, step.answered);
          }
          const busy = sync.busy ?? [];
          expect(busy.map(({ key }) => key)).toEqual(model.order);
          for (const entry of busy) {
            expect(entry.runs).toBe(model.runs.get(entry.key)?.size);
          }
          const expected = model.order.filter((key) => {
            const runs = model.runs.get(key) ?? new Set();
            const last = busy.find((entry) => entry.key === key)?.runId;
            return runs.size >= 3 && last !== sync.runId;
          });
          expect([...readPastOf(sync)].sort()).toEqual(expected.sort());
        }
      }),
    );
  });
});
