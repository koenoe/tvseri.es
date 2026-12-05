import { withMembership } from '../state';
import { stopChangeOf, stopEndedBy } from '../stop';
import type { MarkingStoreApi } from '../store';
import type { MarkingOp } from '../types';

/**
 * The stop `ops` leave (`stopChangeOf`), here at once: every lane and
 * shelf drops or brings back the show, and the library ids' `stopped`
 * follow. Returns the rollback, given what the server saved: a mark that
 * ended a stop and saved a regular episode ended it there too.
 */
export function stopFor(
  store: MarkingStoreApi,
  seriesId: number,
  ops: ReadonlyArray<MarkingOp>,
) {
  const change = stopChangeOf(ops);
  if (change === undefined) {
    return () => {};
  }
  const prior = store.getState().stopped[seriesId];
  const apply = (value: boolean | undefined) => {
    store.getState().setStopped(seriesId, value);
    const stopped = value ?? false;
    store
      .getState()
      .updateLibraryIds((ids) =>
        withMembership(ids, 'stopped', [seriesId], stopped),
      );
  };
  apply(change);
  return (saved: ReadonlyArray<MarkingOp>) => {
    if (!change && stopEndedBy(true, saved)) {
      return;
    }
    if (store.getState().stopped[seriesId] === change) {
      apply(prior);
    }
  };
}
