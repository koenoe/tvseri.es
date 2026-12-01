import * as v from 'valibot';

import { readDisplayUsername } from '@/auth/displayUsername';
import { browserStorage } from '@/lib/browserStorage';
import { readHint, writeHint } from '@/lib/viewer/hintStorage';
import { HINT_KEYS } from '@/lib/viewer/htmlHints';

/** Most shows kept: past this the oldest answers drop out. */
const MAX_IDS = 500;

/** A stray value in the list is dropped, the rest kept */
const PromptHintSchema = v.object({
  ids: v.pipe(
    v.array(v.unknown()),
    v.transform((ids) => ids.filter((id) => typeof id === 'number')),
  ),
});

/**
 * Remembers on this browser that the first-tracking prompt is done for a
 * show: answered by the signed-in viewer (`u` = their display username) or
 * dismissed by a visitor (`u` = ''). The pre-paint script reads it and hides
 * the prompt before the first paint next time (`data-show-prompt="no"`).
 * Storage can throw (private mode): then there is no hint.
 */
export function rememberPromptAnswer(seriesId: number): void {
  const owner = readDisplayUsername(document.cookie) ?? '';
  const storage = browserStorage();
  const ids =
    readHint(storage, HINT_KEYS.prompt, PromptHintSchema, owner)?.ids ?? [];
  if (ids.includes(seriesId)) {
    return;
  }
  writeHint(
    storage,
    HINT_KEYS.prompt,
    { ids: [...ids, seriesId].slice(-MAX_IDS) },
    owner,
  );
}
