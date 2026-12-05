import type { AiringBinge } from '@tvseri.es/schemas';
import { endsWait, isSetAside, isSnoozed } from '@tvseri.es/utils';
import { waitingIn } from '@/lib/series/binge';

import { nextEpisode, parseCode } from './progress';
import type { MarkingOp, SeriesBase } from './types';

/**
 * The overview's set-aside rule (`isSetAside`) for a wait chosen in this
 * tab (B on a tile): the show leaves the "watch this now" lanes while its
 * next episode is in the waiting season. `binge` is the show's (read when
 * its Remote opened); unknown, nothing is set aside. The next load has the
 * server leave it out.
 */
export function setAsideByWait(
  view: SeriesBase | undefined,
  binge: AiringBinge | null | undefined,
): boolean {
  const waiting = view ? waitingIn(binge, view.prefs?.waitSeason) : null;
  return (
    Boolean(view) &&
    isSetAside(waiting, view && nextEpisode(view)?.seasonNumber)
  );
}

/**
 * The lanes' one set-aside rule for a show in this tab, as the overview's
 * blocks leave it out on the next load: stopped here, snoozed until a time
 * still to come (`isSnoozed`; one that ran out counts as watching again),
 * or waiting for the full season (`setAsideByWait`)
 */
export const isSetAsideHere = (
  view: SeriesBase | undefined,
  here: Readonly<{
    stopped: boolean;
    binge: AiringBinge | null | undefined;
    now: number;
  }>,
): boolean =>
  here.stopped ||
  isSnoozed(view?.prefs, here.now) ||
  setAsideByWait(view, here.binge);

/**
 * The prefs change a write's marks make, as the API makes it in the same
 * request (`endsWait`): a new watch of a regular episode of the season
 * waited for, after the wait was chosen, ends the wait. Null otherwise.
 */
export function waitEndedBy(
  view: SeriesBase | undefined,
  ops: ReadonlyArray<MarkingOp>,
): MarkingOp | null {
  const wait = view?.prefs?.waitSeason;
  const ends = ops.some(
    (op) =>
      op.kind === 'mark' &&
      Object.entries(op.records).some(([code, record]) => {
        const ref = parseCode(code);
        return (
          ref !== null &&
          endsWait(wait, {
            seasonNumber: ref.seasonNumber,
            watchedAt: record.watchedAt,
          })
        );
      }),
  );
  return ends ? { kind: 'prefs', patch: { waitSeason: null } } : null;
}

/**
 * Undo of a mark that ended the wait puts the wait back: the prior view
 * waited and the current one doesn't. Null otherwise.
 */
export function waitRestoredBy(
  prior: SeriesBase,
  current: SeriesBase,
): MarkingOp | null {
  const wait = prior.prefs?.waitSeason;
  return wait && !current.prefs?.waitSeason
    ? { kind: 'prefs', patch: { waitSeason: wait } }
    : null;
}
