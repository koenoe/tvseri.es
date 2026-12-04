import { PositiveIdSchema, type UpdateSeriesPrefs } from '@tvseri.es/schemas';
import * as v from 'valibot';

import type { ActionResult } from '@/lib/actions/result';

/**
 * "Still watching?" (Paused): Snooze, written as the per-show pref `paused`
 * through the marking core's `updateSeriesPrefs` server action (the core's
 * one write path for prefs; the proxy refreshes the session, Next runs
 * actions one at a time). The API dates its end (`snoozedUntil`), so the
 * series is set aside until then (`isSnoozed`). Stop watching is the core's
 * own command (`stop`): it changes every list at once and toasts where. The
 * lane answers a snooze at once itself and rolls back on the shared error
 * toast.
 */

/** The most shows one answer sends (a row answers one; Stop all is the bulk stop) */
export const MAX_PAUSED = 20;

const PausedIdsSchema = v.pipe(
  v.array(PositiveIdSchema),
  v.maxLength(MAX_PAUSED),
);

type Update = (
  seriesId: number,
  patch: UpdateSeriesPrefs,
) => Promise<ActionResult<unknown>>;

export type PausedAnswer = Readonly<{
  /** The shows the API took; the rest go back to the lane */
  done: ReadonlyArray<number>;
  ok: boolean;
}>;

/**
 * One Snooze per show, one after the other (never a burst). Invalid or too
 * many ids send nothing.
 */
export async function snoozePaused(
  seriesIds: ReadonlyArray<number>,
  update: Update,
): Promise<PausedAnswer> {
  const ids = v.safeParse(PausedIdsSchema, seriesIds);
  if (!ids.success) {
    return { done: [], ok: false };
  }
  const done: number[] = [];
  for (const id of ids.output) {
    const result = await update(id, { paused: 'snooze' }).catch(() => null);
    if (result?.ok) {
      done.push(id);
    }
  }
  return { done, ok: done.length === ids.output.length };
}
