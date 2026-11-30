import { isImportOpen, type LastImport } from '@tvseri.es/schemas';
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import type { ImportRow } from '@/lib/import/contract';
import { importedEpisodes } from '@/lib/import/lastImport';
import type { ColumnMapping } from './columns';
import {
  type ImportAction,
  type ImportState,
  importedCount,
  importReducer,
  initialImportState,
  type RunState,
} from './importState';
import { runUndoable, undoableImport } from './lastImport';

fc.configureGlobal({ numRuns: 300, seed: 20261130 });

const IDS = [
  '00000000-0000-4000-8000-000000000001',
  '00000000-0000-4000-8000-000000000002',
];

/** Epoch ms, as the API stamps them (never 0) */
const stamp = fc.integer({ max: 2_000_000_000_000, min: 1 });

const lastImport: fc.Arbitrary<LastImport> = fc.record(
  {
    createdAt: stamp,
    importId: fc.constantFrom(...IDS),
    skipped: fc.nat(5),
    undoneAt: stamp,
    undoRequestedAt: stamp,
    written: fc.nat(5),
  },
  { requiredKeys: ['createdAt', 'importId', 'written'] },
);

const MAPPING: ColumnMapping = {
  date: '',
  episode: 'e',
  season: 's',
  service: { kind: 'none' },
  show: 't',
};

/** A running import of five rows */
const started = () =>
  (
    [
      {
        file: { headers: [], name: 'f.csv', rows: [] },
        prepared: {
          datedRows: 0,
          dateOrder: 'unknown',
          dateProblems: [],
          hasAssumedDates: false,
          importable: 5,
          rows: [] as ImportRow[],
          showCount: 1,
          skipped: { films: 0, repeats: 0 },
          tooLong: [],
          undatedRows: 5,
        },
        runId: 1,
        source: { kind: 'csv', mapping: MAPPING, recognised: true },
        type: 'loaded',
      },
      { type: 'importStarting' },
      { createdAt: 1, importId: IDS[0]!, type: 'importCreated' },
    ] as ImportAction[]
  ).reduce(importReducer, initialImportState);

describe('import-38: undoable means really undoable', () => {
  it('undoableImport offers an import that wrote episodes and whose Undo never started', () => {
    fc.assert(
      fc.property(fc.option(lastImport, { nil: undefined }), (last) => {
        const offered = undoableImport(last);
        const isUndoable =
          last !== undefined &&
          last.written > 0 &&
          last.undoRequestedAt === undefined &&
          last.undoneAt === undefined;
        expect(offered !== null).toBe(isUndoable);
        if (offered) {
          expect(offered).toEqual({
            createdAt: last!.createdAt,
            importId: last!.importId,
            written: last!.written,
          });
        }
      }),
    );
  });

  it('isImportOpen: that id, and no Undo asked for or done', () => {
    fc.assert(
      fc.property(
        fc.option(lastImport, { nil: undefined }),
        fc.constantFrom(...IDS),
        (last, id) => {
          expect(isImportOpen(last, id)).toBe(
            last?.importId === id &&
              last.undoRequestedAt === undefined &&
              last.undoneAt === undefined,
          );
        },
      ),
    );
  });

  it('a run stopped on a conflict (undone or replaced already) offers no Undo', () => {
    fc.assert(
      fc.property(
        fc.constantFrom(
          'unauthenticated' as const,
          'conflict' as const,
          'failed' as const,
          'undoing' as const,
        ),
        fc.nat(5),
        (reason, written) => {
          const actions: ImportAction[] = [
            {
              event: {
                current: null,
                problems: [],
                shows: [],
                skipped: 0,
                status: 'progress',
                written,
              },
              type: 'importEvent',
            } as const,
            { chunk: 0, type: 'chunkDone' } as const,
            { chunk: 1, reason, type: 'importStopped' } as const,
          ];
          const state = actions.reduce(importReducer, started());
          const run = (state as Extract<ImportState, { step: 'import' }>)
            .run as RunState;
          expect(runUndoable(run) !== null).toBe(
            reason !== 'conflict' && written > 0,
          );
        },
      ),
    );
  });
});

describe('import-36: one number for the episodes an import brought in', () => {
  it('the nav’s count of the last import is the result card’s for the same writes', () => {
    fc.assert(
      fc.property(
        fc.array(fc.record({ skipped: fc.nat(25), written: fc.nat(25) }), {
          maxLength: 8,
        }),
        (batches) => {
          const state = batches.reduce(
            (s, { skipped, written }) =>
              importReducer(s, {
                event: {
                  current: null,
                  problems: [],
                  shows: [],
                  skipped,
                  status: 'progress',
                  written,
                },
                type: 'importEvent',
              }),
            started(),
          );
          const run = (state as Extract<ImportState, { step: 'import' }>).run;
          // The API adds each answered batch to the import (import-15)
          const last: LastImport = {
            createdAt: 1,
            importId: IDS[0]!,
            skipped: batches.reduce((sum, b) => sum + b.skipped, 0),
            written: batches.reduce((sum, b) => sum + b.written, 0),
          };
          expect(importedEpisodes(last)).toBe(importedCount(run));
        },
      ),
    );
  });
});
