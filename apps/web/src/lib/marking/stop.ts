import { episodeCode, type StoppedAt } from '@tvseri.es/schemas';
import { isStopped, lastWatchOf, stoppedAtOf } from '@tvseri.es/utils';

import { parseCode } from './progress';
import type { MarkingState } from './store';
import type { MarkingOp, SeriesBase } from './types';

/**
 * Stopped in the marking core, pure. A show is stopped here as this tab
 * last set it (`stopped`: a stop, Watching again, a mark that ended one),
 * else as its seeded prefs say (`isStopped`, a stored hide too).
 */
export const isStoppedHere = (
  state: Pick<MarkingState, 'series' | 'stopped'>,
  seriesId: number,
): boolean =>
  state.stopped[seriesId] ?? isStopped(state.series[seriesId]?.view.prefs);

/** The view's last watch by the one rule (`lastWatchOf`) */
const lastWatchIn = (view: SeriesBase) =>
  lastWatchOf(
    Object.entries(view.watched).flatMap(([key, record]) => {
      const ref = parseCode(key);
      return ref ? [{ ...ref, ...record }] : [];
    }),
  );

/**
 * Where the show is stopped (`stoppedAtOf`): as recorded, else (a stop with
 * no place stored, or one this tab just made) its last watch. null when it
 * isn't stopped, or nothing regular is watched.
 */
export const stoppedPlace = (
  view: SeriesBase,
  stopped: boolean,
): StoppedAt | null =>
  stopped
    ? stoppedAtOf({ ...view.prefs, paused: 'stop' }, lastWatchIn(view))
    : null;

/**
 * Where a stop pressed now lands, as the API records it: the last watch,
 * keeping the stored date when the place is the same. null with nothing
 * regular watched. "Keeps your place at S02E03" names its code.
 */
export const placeToStop = (
  view: SeriesBase,
  now: number,
): StoppedAt | null => {
  const last = lastWatchIn(view);
  if (!last) {
    return null;
  }
  const code = episodeCode(last);
  const stored = view.prefs?.stoppedAt;
  return stored?.code === code ? stored : { at: now, code };
};

/** Whether `ops` mark a regular episode: new watching */
const marksRegular = (ops: ReadonlyArray<MarkingOp>) =>
  ops.some(
    (op) =>
      op.kind === 'mark' &&
      Object.keys(op.records).some(
        (code) => (parseCode(code)?.seasonNumber ?? 0) > 0,
      ),
  );

/**
 * A new watch of a regular episode of a stopped show ends the stop as Keep
 * (the API does in the same request); its place stays. Null otherwise.
 */
export function stopEndedBy(
  stopped: boolean,
  ops: ReadonlyArray<MarkingOp>,
): MarkingOp | null {
  return stopped && marksRegular(ops)
    ? { kind: 'prefs', patch: { paused: 'keep' } }
    : null;
}

/**
 * Undo of a mark that ended a stop stops the show again, at the place and
 * month it had (the API keeps them for the same place). Null otherwise.
 */
export function stopRestoredBy(
  prior: SeriesBase,
  current: SeriesBase,
): MarkingOp | null {
  return isStopped(prior.prefs) && !isStopped(current.prefs)
    ? {
        kind: 'prefs',
        patch: { paused: 'stop', stoppedAt: prior.prefs?.stoppedAt ?? null },
      }
    : null;
}

/**
 * Undo of a write that stopped the show (`stopAt`): the answer it replaced
 * comes back, as the stop's own Undo puts it (none: Paused asks again); a
 * show stopped before, at another place, is stopped again where it was (the
 * API places it from the marks put back). Null otherwise.
 */
export function stopUndoneBy(
  prior: SeriesBase,
  current: SeriesBase,
): MarkingOp | null {
  if (!isStopped(current.prefs)) {
    return null;
  }
  if (!isStopped(prior.prefs)) {
    return { kind: 'prefs', patch: { paused: prior.prefs?.paused ?? null } };
  }
  const was = prior.prefs?.stoppedAt ?? null;
  return was?.code === current.prefs?.stoppedAt?.code
    ? null
    : { kind: 'prefs', patch: { paused: 'stop', stoppedAt: was } };
}

/** The stop `ops` leave: stopped, not, or unchanged (`undefined`) */
export function stopChangeOf(
  ops: ReadonlyArray<MarkingOp>,
): boolean | undefined {
  let change: boolean | undefined;
  for (const op of ops) {
    if (op.kind === 'prefs' && op.patch.paused !== undefined) {
      change = isStopped(op.patch);
    }
  }
  return change;
}
