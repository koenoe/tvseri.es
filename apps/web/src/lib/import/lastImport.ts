import type { LastImport } from '@tvseri.es/schemas';

/**
 * Episodes from the import that are in the history now: the ones it added
 * plus the ones that were there already.
 */
export const importedEpisodes = (last: LastImport): number =>
  last.written + (last.skipped ?? 0);

/** The import is still in the history: not undone, no undo asked, and it added something */
export const importStands = (
  last: LastImport | null | undefined,
): last is LastImport =>
  !!last && !last.undoneAt && !last.undoRequestedAt && last.written > 0;
