import type { UpdateSeriesPrefs } from '@tvseri.es/schemas';

import type { MarkingPrefs } from './types';

/**
 * A prefs op as the API's prefs write takes it: the fields it changes, the
 * wait by its season. The API dates a wait and a snooze and places a stop
 * itself (`stoppedAt`), never the client.
 */
export const prefsPatchOf = (
  patch: Partial<MarkingPrefs>,
): UpdateSeriesPrefs => ({
  ...(patch.neverAskBefore !== undefined
    ? { neverAskBefore: patch.neverAskBefore }
    : {}),
  ...(patch.firstTrackingAnsweredAt !== undefined
    ? { firstTrackingAnswered: patch.firstTrackingAnsweredAt !== null }
    : {}),
  ...(patch.waitSeason !== undefined
    ? { waitSeason: patch.waitSeason?.season ?? null }
    : {}),
  ...(patch.paused !== undefined ? { paused: patch.paused } : {}),
});
