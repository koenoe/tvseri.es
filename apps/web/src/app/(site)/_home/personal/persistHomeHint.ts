import * as v from 'valibot';

import { browserStorage } from '@/lib/browserStorage';
import { readHint, writeHint } from '@/lib/viewer/hintStorage';
import { HINT_KEYS } from '@/lib/viewer/htmlHints';

/** What Continue watching's slot drew (`ContinueOrGetStarted`) */
export type HomeSlot = 'continue' | 'get-started' | 'none';

export type HomeHintValue = Readonly<
  | {
      slot: Exclude<HomeSlot, 'get-started'>;
      /** a sync note showed (`data-home-sync`); unknown: as it was */
      syncNote?: boolean;
      /** the In progress rows the lane drew (`liveContinue`'s `laneRows`) */
      laneRows?: number;
    }
  | {
      slot: 'get-started';
      /** the passkey offer showed under it (`data-home-passkey`) */
      passkeyOffer: boolean;
    }
  | { weekCount: number }
>;

/** Four tickets and more draw the same placeholder: three and the fold pill */
const WEEK_COUNT_CAP = 4;

const SlotSyncSchema = v.object({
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
  if ('passkeyOffer' in hint) {
    writeHint(
      storage,
      HINT_KEYS.slot,
      { s: hint.slot, ...(hint.passkeyOffer && { p: 1 }) },
      username,
    );
  } else if ('slot' in hint) {
    const keepSync =
      hint.syncNote === undefined
        ? Boolean(
            readHint(storage, HINT_KEYS.slot, SlotSyncSchema, username)?.y,
          )
        : hint.syncNote;
    // three rows is what a placeholder draws without a hint: only fewer is kept
    const l = hint.laneRows === 1 || hint.laneRows === 2 ? hint.laneRows : null;
    writeHint(
      storage,
      HINT_KEYS.slot,
      { s: hint.slot, ...(keepSync && { y: 1 }), ...(l && { l }) },
      username,
    );
  } else {
    const n = Math.min(hint.weekCount, WEEK_COUNT_CAP);
    writeHint(storage, HINT_KEYS.week, { n }, username);
  }
}
