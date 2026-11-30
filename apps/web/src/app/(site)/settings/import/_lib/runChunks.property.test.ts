import fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import type { ImportProblem, ImportRow } from '@/lib/import/contract';
import type { ColumnMapping } from './columns';
import {
  answeredRows,
  type ImportAction,
  type ImportState,
  importReducer,
  initialImportState,
} from './importState';
import type { PreparedImport } from './prepareRows';
import { planChunks, runChunks } from './runChunks';

fc.configureGlobal({ numRuns: 100, seed: 20261130 });

const TITLES = ['Dark', 'dark', 'Top Boy', 'Fargo', ' Fargo ', 'Lost'];

const rowsOf = (minLength: number) =>
  fc
    .array(
      fc.record({
        seriesId: fc.option(fc.constantFrom(1, 2), { nil: undefined }),
        title: fc.constantFrom(...TITLES),
      }),
      { maxLength: 180, minLength, size: 'max' },
    )
    .map((cells) =>
      cells.map(
        ({ seriesId, title }, index): ImportRow => ({
          episode: index + 1,
          index,
          season: 1,
          title,
          watchedAt: null,
          ...(seriesId === undefined ? {} : { seriesId }),
        }),
      ),
    );

const importRows = rowsOf(0);

const showOf = (row: ImportRow) =>
  row.seriesId === undefined
    ? row.title.trim().toLowerCase()
    : `#${row.seriesId}`;

describe('import-29: planChunks is a deterministic, size-bounded permutation', () => {
  it('every row once, no chunk over size, the same chunks every time, a small show in one chunk', () => {
    fc.assert(
      fc.property(importRows, fc.integer({ max: 60, min: 1 }), (rows, size) => {
        const chunks = planChunks(rows, size);
        expect(
          chunks
            .flat()
            .map((row) => row.index)
            .sort((a, b) => a - b),
        ).toEqual(rows.map((row) => row.index));
        for (const chunk of chunks) {
          expect(chunk.length).toBeGreaterThan(0);
          expect(chunk.length).toBeLessThanOrEqual(size);
        }
        expect(planChunks(rows, size)).toEqual(chunks);
        // Shows in the order they first appear, each show's rows in file order
        const firstSeen = (list: ReadonlyArray<ImportRow>) => [
          ...new Set(list.map(showOf)),
        ];
        expect(firstSeen(chunks.flat())).toEqual(firstSeen(rows));
        for (const show of firstSeen(rows)) {
          const indices = (list: ReadonlyArray<ImportRow>) =>
            list.filter((row) => showOf(row) === show).map((row) => row.index);
          expect(indices(chunks.flat())).toEqual(indices(rows));
        }

        const chunkOf = new Map<string, Set<number>>();
        chunks.forEach((chunk, i) => {
          for (const row of chunk) {
            const set = chunkOf.get(showOf(row)) ?? new Set();
            set.add(i);
            chunkOf.set(showOf(row), set);
          }
        });
        for (const [show, set] of chunkOf) {
          const count = rows.filter((row) => showOf(row) === show).length;
          if (count <= size) {
            expect(set.size).toBe(1);
          }
        }
      }),
    );
  });
});

/** How the route answers one request */
type Answer =
  | Readonly<{
      kind: 'ok';
      batches: number;
      problemShare: number;
      /** Microtasks before it answers: requests may finish out of order */
      latency: number;
    }>
  | Readonly<{ kind: 'status'; status: 401 | 409 | 500 }>
  /** Answers some batches, then an error event */
  | Readonly<{ kind: 'midStream'; batches: number }>
  | Readonly<{ kind: 'network' }>;

const answer: fc.Arbitrary<Answer> = fc.oneof(
  {
    arbitrary: fc.record({
      batches: fc.integer({ max: 3, min: 1 }),
      kind: fc.constant('ok' as const),
      latency: fc.nat(6),
      problemShare: fc.double({ max: 1, min: 0, noNaN: true }),
    }),
    weight: 4,
  },
  fc.record({
    kind: fc.constant('status' as const),
    status: fc.constantFrom(401 as const, 409 as const, 500 as const),
  }),
  fc.record({
    batches: fc.integer({ max: 2, min: 1 }),
    kind: fc.constant('midStream' as const),
  }),
  fc.constant({ kind: 'network' } as const),
);

const problemOf = (row: ImportRow): ImportProblem => ({
  index: row.index,
  kind: 'series-not-found',
  row: { episode: String(row.episode), season: '1', title: row.title },
});

/** The route: each row of a chunk answered once, as written, skipped or a problem */
const scriptedFetch = (script: ReadonlyArray<Answer>) => {
  let call = 0;
  return (async (_url: RequestInfo | URL, init?: RequestInit) => {
    const step =
      script[call] ??
      ({ batches: 1, kind: 'ok', latency: 0, problemShare: 0 } as const);
    call += 1;
    if (step.kind === 'network') {
      throw new TypeError('network down');
    }
    if (step.kind === 'status') {
      return new Response('{}', { status: step.status });
    }
    const { rows } = JSON.parse(String(init?.body)) as { rows: ImportRow[] };
    for (let tick = 0; step.kind === 'ok' && tick < step.latency; tick++) {
      await Promise.resolve();
    }
    const size = Math.ceil(rows.length / step.batches);
    const lines: unknown[] = [];
    for (let at = 0; at < rows.length; at += size) {
      const batch = rows.slice(at, at + size);
      const problems =
        step.kind === 'ok' ? Math.floor(batch.length * step.problemShare) : 0;
      const answered = batch.length - problems;
      lines.push({
        current: batch[0]?.title ?? null,
        problems: batch.slice(0, problems).map(problemOf),
        shows: [],
        skipped: Math.floor(answered / 3),
        status: 'progress',
        written: answered - Math.floor(answered / 3),
      });
    }
    if (step.kind === 'midStream') {
      lines.splice(step.batches);
      lines.push({ error: 'failed', status: 'error' });
    }
    return new Response(
      lines.map((line) => `${JSON.stringify(line)}\n`).join(''),
    );
  }) as typeof fetch;
};

const MAPPING: ColumnMapping = {
  date: '',
  episode: 'e',
  season: 's',
  service: { kind: 'none' },
  show: 't',
};

const preparedOf = (rows: ReadonlyArray<ImportRow>): PreparedImport => ({
  datedRows: 0,
  dateOrder: 'unknown',
  dateProblems: [],
  hasAssumedDates: false,
  importable: rows.length,
  rows: [...rows],
  showCount: 1,
  skipped: { films: 0, repeats: 0 },
  tooLong: [],
  undatedRows: rows.length,
});

describe('import-30: the resume point never moves back past finished work', () => {
  it('resumeChunk never decreases, answered rows never pass the total, a finished import answered each row once', async () => {
    await fc.assert(
      fc.asyncProperty(
        // Over one chunk of 50: stops and resumes past the first
        rowsOf(51),
        fc.array(answer, { maxLength: 12 }),
        async (rows, script) => {
          let state: ImportState = [
            {
              file: { headers: [], name: 'f.csv', rows: [] },
              prepared: preparedOf(rows),
              runId: 1,
              source: { kind: 'csv', mapping: MAPPING, recognised: true },
              type: 'loaded',
            } as ImportAction,
            { type: 'importStarting' } as ImportAction,
            {
              createdAt: 1,
              importId: 'imp-1',
              type: 'importCreated',
            } as ImportAction,
          ].reduce(importReducer, initialImportState);
          const runOf = () => {
            if (state.step !== 'import') {
              throw new Error('not importing');
            }
            return state.run;
          };
          // runChunks reads a throw in its callbacks as a failed chunk, so
          // broken rules are collected and checked after the run
          const broken: string[] = [];
          let lastResume = 0;
          const dispatch = (action: ImportAction) => {
            state = importReducer(state, action);
            const run = runOf();
            if (run.resumeChunk < lastResume) {
              broken.push(`${action.type} moved back to ${run.resumeChunk}`);
            }
            if (
              action.type === 'chunkDone' &&
              run.resumeChunk !== action.chunk + 1
            ) {
              broken.push(
                `chunkDone ${action.chunk} resumes at ${run.resumeChunk}`,
              );
            }
            if (
              action.type === 'importStopped' &&
              run.resumeChunk !== action.chunk
            ) {
              broken.push(
                `stopped at ${action.chunk} resumes at ${run.resumeChunk}`,
              );
            }
            lastResume = run.resumeChunk;
            if (answeredRows(run) > run.total) {
              broken.push(`${answeredRows(run)} answered of ${run.total}`);
            }
          };

          const fetcher = scriptedFetch(script);
          // One Continue per stop, as the user would press it
          for (let attempt = 0; attempt <= script.length; attempt++) {
            const outcome = await runChunks({
              fetcher,
              from: runOf().resumeChunk,
              importId: 'imp-1',
              kind: 'import',
              onChunkDone: (chunk) => dispatch({ chunk, type: 'chunkDone' }),
              onEvent: (event) => dispatch({ event, type: 'importEvent' }),
              rows,
              signal: new AbortController().signal,
            });
            if (outcome.status === 'done') {
              dispatch({ type: 'importFinished' });
              break;
            }
            if (outcome.status === 'stopped') {
              dispatch({
                chunk: outcome.chunk,
                reason: outcome.reason,
                type: 'importStopped',
              });
              dispatch({ type: 'importResumed' });
            }
          }
          expect(broken).toEqual([]);
          expect(runOf().phase).toBe('done');
          expect(answeredRows(runOf())).toBe(rows.length);
        },
      ),
    );
  });
});
