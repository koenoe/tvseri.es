import { sleep } from '@tvseri.es/utils';

import { showToast } from '@/components/ui/toast/showToast';

import { undoImport } from './actions';
import { readLastImport } from './lastImportStatus';

/** The first look; each wait after is half again as long, up to the cap */
const FIRST_WAIT_MS = 2000;
const WAIT_CAP_MS = 30_000;
/** The API says seconds to a minute: past this the page says it's slow */
const SLOW_AFTER_MS = 3 * 60_000;
/** A tab left open stops asking after this; a reload shows where it is */
const GIVE_UP_AFTER_MS = 30 * 60_000;

/** Asks the API to undo an import; a toast says so when it can't. */
export async function requestUndo(importId: string): Promise<boolean> {
  const result = await undoImport(importId).catch(() => null);
  if (!result?.ok) {
    showToast({ title: 'Couldn’t undo the import. Try again.', tone: 'error' });
    return false;
  }
  return true;
}

/**
 * Polls the last import until it is undone (or is no longer the last one),
 * then calls `onUndone`, however long that takes, ever less often. Past
 * about three minutes `onSlow` runs once and a toast says it finishes on
 * its own; the button then says to check back, which stays true whether it
 * lands while the page is open or after. `signal` stops it (the importer
 * left the page): no read after that, and no callback.
 */
export async function pollUntilUndone(
  importId: string,
  {
    onSlow,
    onUndone,
    signal,
  }: Readonly<{
    onSlow: () => void;
    onUndone: () => void;
    signal: AbortSignal;
  }>,
): Promise<void> {
  let wait = FIRST_WAIT_MS;
  let waited = 0;
  let slow = false;
  while (waited < GIVE_UP_AFTER_MS) {
    await sleep(wait);
    if (signal.aborted) {
      return;
    }
    waited += wait;
    wait = Math.min(WAIT_CAP_MS, Math.round(wait * 1.5));
    const last = await readLastImport();
    if (signal.aborted) {
      return;
    }
    if (
      last === null ||
      (last && (last.importId !== importId || last.undoneAt))
    ) {
      onUndone();
      return;
    }
    if (!slow && waited >= SLOW_AFTER_MS) {
      slow = true;
      onSlow();
      showToast({
        title:
          'Undo is taking longer than usual. It finishes on its own: check back later.',
      });
    }
  }
}
