import * as v from 'valibot';

import { browserStorage } from '@/lib/browserStorage';
import { readHint, writeHint } from '@/lib/viewer/hintStorage';
import { HINT_KEYS } from '@/lib/viewer/htmlHints';

/** What Continue watching's slot drew (`ContinueWatchingSlot`): an empty Up next is `none`, its empty state or not */
export type HomeSlot = 'continue' | 'none';

export type HomeHintValue = Readonly<
  | {
      slot: HomeSlot;
      syncNote?: boolean;
      /** a first sync's strip showed (`SyncStrip`); undefined when the links weren't read */
      syncStrip?: boolean;
      /** the In progress rows the lane drew (`liveContinue`'s `laneRows`) */
      laneRows?: number;
    }
  | { weekCount: number }
>;

/** Four tickets and more draw the same placeholder: three and the fold pill */
const WEEK_COUNT_CAP = 4;

const SlotSyncSchema = v.object({
  p: v.optional(v.literal(1)),
  y: v.optional(v.literal(1)),
});

/**
 * Keeps one of Home's hints current for the next first paint
 * (`lib/viewer/htmlHints.ts`), for one account. Wrong either way costs one
 * shift, as without a hint: a section that fills shows up where nothing was
 * held, one that empties folds its placeholder. Without storage there is no
 * hint.
 */
export function persistHomeHint(
  username: string | null,
  hint: HomeHintValue,
): void {
  if (!username) {
    return;
  }
  const storage = browserStorage();
  if ('slot' in hint) {
    // links that weren't read keep what the last visit drew
    const kept =
      hint.syncNote === undefined || hint.syncStrip === undefined
        ? readHint(storage, HINT_KEYS.slot, SlotSyncSchema, username)
        : null;
    const keepSync = hint.syncNote ?? Boolean(kept?.y);
    const keepStrip = hint.syncStrip ?? Boolean(kept?.p);
    // three rows is what a placeholder draws without a hint: only fewer is kept
    const l = hint.laneRows === 1 || hint.laneRows === 2 ? hint.laneRows : null;
    writeHint(
      storage,
      HINT_KEYS.slot,
      {
        s: hint.slot,
        ...(keepSync && { y: 1 }),
        ...(keepStrip && { p: 1 }),
        ...(l && { l }),
      },
      username,
    );
  } else {
    const n = Math.min(hint.weekCount, WEEK_COUNT_CAP);
    writeHint(storage, HINT_KEYS.week, { n }, username);
  }
}
