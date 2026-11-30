import fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import type { ImportedShow, ImportProblem } from '@/lib/import/contract';
import type { PickedFix } from '../../_components/problems/fix';
import type { ColumnMapping } from './columns';
import {
  answeredRows,
  fixedExtra,
  type ImportAction,
  type ImportState,
  importedCount,
  importReducer,
  initialImportState,
  liveRate,
  type RunState,
  showCount,
  topShows,
  writtenCount,
} from './importState';
import type { PreparedImport } from './prepareRows';

fc.configureGlobal({ numRuns: 200, seed: 20261130 });

const MAPPING: ColumnMapping = {
  date: '',
  episode: 'e',
  season: 's',
  service: { kind: 'none' },
  show: 't',
};

const prepared = (importable: number): PreparedImport => ({
  datedRows: 0,
  dateOrder: 'unknown',
  dateProblems: [],
  hasAssumedDates: false,
  importable,
  rows: [],
  showCount: 1,
  skipped: { films: 0, repeats: 0 },
  tooLong: [],
  undatedRows: importable,
});

const checking = (importable: number): ImportState =>
  importReducer(initialImportState, {
    file: { headers: [], name: 'f.csv', rows: [] },
    prepared: prepared(importable),
    runId: 1,
    source: { kind: 'csv', mapping: MAPPING, recognised: true },
    type: 'loaded',
  });

const runOf = (state: ImportState): RunState | null =>
  state.step === 'import' ? state.run : null;

const show = (id: number, count: number): ImportedShow => ({
  count,
  id,
  posterImage: null,
  slug: `show-${id}`,
  title: `Show ${id}`,
});

const progress = (
  written: number,
  skipped: number,
  problems: number,
  shows: ReadonlyArray<ImportedShow> = [],
): ImportAction => ({
  event: {
    current: null,
    problems: Array.from(
      { length: problems },
      (_, index): ImportProblem => ({
        index,
        kind: 'series-not-found',
        row: { episode: '1', season: '1', title: 'x' },
      }),
    ),
    shows,
    skipped,
    status: 'progress',
    written,
  },
  type: 'importEvent',
});

/** Every step the import itself can be told, in any order */
const lifecycleAction: fc.Arbitrary<ImportAction> = fc.oneof(
  fc.constant({ type: 'importStarting' } as const),
  fc
    .constantFrom('imp-1', 'imp-2')
    .map(
      (importId) =>
        ({ createdAt: 1, importId, type: 'importCreated' }) as const,
    ),
  fc
    .record({
      chunk: fc.nat(4),
      reason: fc.constantFrom(
        'unauthenticated' as const,
        'conflict' as const,
        'failed' as const,
        'undoing' as const,
      ),
    })
    .map((stop) => ({ ...stop, type: 'importStopped' }) as const),
  fc.constant({ type: 'importResumed' } as const),
  fc.nat(4).map((chunk) => ({ chunk, type: 'chunkDone' }) as const),
  fc.constant(progress(1, 0, 0)),
  fc.constant({ type: 'importFinished' } as const),
  fc.constant({ type: 'undoRequested' } as const),
  fc.constant({ type: 'undoFailed' } as const),
  fc.constant({ type: 'undone' } as const),
);

describe('import-31: Continue always recovers', () => {
  it('importCreated lands only from starting, or running without an id; a failed start continues into running', () => {
    fc.assert(
      fc.property(fc.array(lifecycleAction, { maxLength: 20 }), (actions) => {
        let state = checking(10);
        for (const action of actions) {
          const before = runOf(state);
          const after = runOf(importReducer(state, action));
          if (action.type === 'importCreated' && before && after !== before) {
            expect(
              before.phase === 'starting' ||
                (before.phase === 'running' && !before.importId),
            ).toBe(true);
          }
          state = importReducer(state, action);

          const run = runOf(state);
          if (run?.phase === 'stopped' && run.importId === null) {
            // Continue: resumed, then the import is created at last
            const recovered = runOf(
              [
                { type: 'importResumed' } as const,
                {
                  createdAt: 2,
                  importId: 'imp-9',
                  type: 'importCreated',
                } as const,
              ].reduce(importReducer, state),
            );
            expect(recovered).toMatchObject({
              importId: 'imp-9',
              phase: 'running',
            });
          }
        }
      }),
    );
  });
});

const pick = (rows: number): PickedFix => ({
  imported: 0,
  kind: 'picked',
  label: 'Top Boy (2019)',
  rows,
  status: 'waiting',
});

const KEYS = ['a', 'b', 'c'] as const;

const fixAction: fc.Arbitrary<ImportAction> = fc.oneof(
  fc
    .record({
      key: fc.constantFrom(...KEYS),
      rows: fc.integer({ max: 5, min: 1 }),
    })
    .map(({ key, rows }) => ({ fix: pick(rows), key, type: 'fix' }) as const),
  fc
    .constantFrom(...KEYS)
    .map(
      (key) =>
        ({ fix: { kind: 'skipped', rows: 2 }, key, type: 'fix' }) as const,
    ),
  fc
    .constantFrom(...KEYS)
    .map((key) => ({ fix: null, key, type: 'fix' }) as const),
  fc.constantFrom(...KEYS).map((key) => ({ key, type: 'fixSending' }) as const),
  fc
    .record({
      key: fc.constantFrom(...KEYS),
      skipped: fc.nat(3),
      written: fc.nat(3),
    })
    .map(({ key, skipped, written }) => ({
      key,
      problems: [],
      skipped,
      type: 'fixResult' as const,
      written,
    })),
  fc.constantFrom(...KEYS).map((key) => ({ key, type: 'fixFailed' }) as const),
);

const started = (importable: number) =>
  [
    { type: 'importStarting' } as const,
    { createdAt: 1, importId: 'imp-1', type: 'importCreated' } as const,
  ].reduce(importReducer, checking(importable));

describe('import-33: fixes count only once sent', () => {
  it('a pick adds what the route answered for it, and nothing before', () => {
    fc.assert(
      fc.property(fc.array(fixAction, { maxLength: 25 }), (actions) => {
        let state = started(10);
        /** Per key: what the route answered since the key was last picked */
        const answered = new Map<string, number | null>();
        for (const action of actions) {
          const before = runOf(state)!;
          state = importReducer(state, action);
          if (action.type === 'fix') {
            answered.set(action.key, null);
          }
          if (
            action.type === 'fixResult' &&
            before.fixes[action.key]?.kind === 'picked'
          ) {
            answered.set(action.key, action.written + action.skipped);
          }
          if (
            (action.type === 'fixFailed' || action.type === 'fixSending') &&
            before.fixes[action.key]?.kind === 'picked'
          ) {
            answered.set(action.key, null);
          }
        }
        const run = runOf(state)!;
        let expected = 0;
        for (const key of KEYS) {
          const fix = run.fixes[key];
          if (fix?.kind === 'picked') {
            expect(fix.status === 'sent').toBe(
              typeof answered.get(key) === 'number',
            );
            expected += answered.get(key) ?? 0;
          }
        }
        expect(fixedExtra(run)).toBe(expected);
      }),
    );
  });
});

describe('import-32: the tally adds up', () => {
  /** One write batch of the route: each row written, skipped or a problem */
  const batch = fc.record({
    problems: fc.nat(3),
    shows: fc.array(
      fc.record({
        count: fc.integer({ max: 4, min: 1 }),
        id: fc.constantFrom(1, 2, 3, 4),
      }),
      { maxLength: 3 },
    ),
    skipped: fc.nat(3),
    written: fc.nat(3),
  });

  it('shows stay unique with their counts summed; the rate stays within 0 and 1', () => {
    fc.assert(
      fc.property(
        fc.array(batch, { maxLength: 12 }),
        fc.array(fc.nat(), { maxLength: 6 }),
        (batches, fixShares) => {
          const total = batches.reduce(
            (sum, b) => sum + b.written + b.skipped + b.problems,
            0,
          );
          let state = started(total);
          for (const b of batches) {
            state = importReducer(
              state,
              progress(
                b.written,
                b.skipped,
                b.problems,
                b.shows.map(({ count, id }) => show(id, count)),
              ),
            );
          }
          state = importReducer(state, { type: 'importFinished' });

          // Picks over the problem rows: each settles at most its own rows
          let left = runOf(state)!.committed.problems.length;
          let fixedIn = 0;
          fixShares.forEach((share, i) => {
            const rows = Math.min(left, (share % 4) + 1);
            if (rows === 0) {
              return;
            }
            left -= rows;
            const key = `fix-${i}`;
            const written = share % (rows + 1);
            fixedIn += written + Math.floor((rows - written) / 2);
            state = [
              { fix: pick(rows), key, type: 'fix' } as const,
              { key, type: 'fixSending' } as const,
              {
                key,
                problems: [],
                skipped: Math.floor((rows - written) / 2),
                type: 'fixResult' as const,
                written,
              },
            ].reduce(importReducer, state);
          });

          const run = runOf(state)!;
          const shows = topShows(run, Number.POSITIVE_INFINITY);
          expect(new Set(shows.map((s) => s.id)).size).toBe(shows.length);
          expect(showCount(run)).toBe(shows.length);
          expect(shows.reduce((sum, s) => sum + s.count, 0)).toBe(
            batches.reduce(
              (sum, b) => sum + b.shows.reduce((n, s) => n + s.count, 0),
              0,
            ),
          );
          expect(answeredRows(run)).toBe(total);
          expect(liveRate(run)).toBeGreaterThanOrEqual(0);
          expect(liveRate(run)).toBeLessThanOrEqual(1);
          expect(writtenCount(run)).toBeLessThanOrEqual(importedCount(run));
          // Imported: new and already watched, plus what picks brought in
          const sum = (pick: (b: (typeof batches)[number]) => number) =>
            batches.reduce((n, b) => n + pick(b), 0);
          expect(importedCount(run)).toBe(
            sum((b) => b.written + b.skipped) + fixedIn,
          );
        },
      ),
    );
  });
});
