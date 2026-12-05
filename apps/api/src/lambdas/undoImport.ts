import { Resource } from 'sst';

import { type UndoImportMessage, undoImport } from '@/lib/imports/undo';
import { resumableStepHandler } from '@/lib/sqs';

/**
 * One message per undo (batch size 1). A big import that doesn't fit one run
 * continues in a new message; a failure retries per message (partial batch
 * response), then dead-letters (alarmed).
 */
export const handler = resumableStepHandler({
  label: 'UNDO IMPORT',
  queueUrl: () => Resource.UndoImportQueue.url,
  run: undoImport,
  summary: (message: UndoImportMessage, outcome) =>
    `${outcome} | User: ${message.userId} | Import: ${message.importId}`,
});
