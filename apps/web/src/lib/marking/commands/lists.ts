import { settled } from '@/lib/actions/settled';
import { listMessage, SEEN_MESSAGE, STARTED_MESSAGE } from '../copy';
import { isStarted } from '../progress';
import { withMembership } from '../state';
import type { Core } from './core';

/**
 * Heart (favourites) or bookmark (watchlist). With `announce` (the show's
 * title) a toast names the change and offers Undo: for a control that
 * doesn't show the list's state as clearly as the heart or bookmark does.
 */
export const createToggleList = ({
  actions,
  deps,
  failureToast,
  putBackOnUndo,
  run,
  signedIn,
  store,
  view,
}: Core) =>
  function toggleList(
    seriesId: number,
    list: 'favorites' | 'watchlist',
    announce?: string,
  ) {
    if (!signedIn()) {
      return;
    }
    const current = view(seriesId);
    const library = store.getState().library;
    const isOn = current?.status
      ? list === 'favorites'
        ? current.status.isFavorited
        : current.status.isWatchlisted
      : library.status === 'ready' && library.ids[list].includes(seriesId);
    const value = !isOn;
    // The API parks the watchlist entry of a show with a regular episode
    // watched, so saving one would silently undo itself at the next mark
    const started =
      (current ? isStarted(current) : false) ||
      (library.status === 'ready' &&
        (library.ids.inProgress.includes(seriesId) ||
          library.ids.watched.includes(seriesId)));
    if (list === 'watchlist' && value && started) {
      const seen =
        library.status === 'ready' && library.ids.watched.includes(seriesId);
      deps.toast({ title: seen ? SEEN_MESSAGE : STARTED_MESSAGE });
      return;
    }
    const setMembership = (on: boolean) =>
      store
        .getState()
        .updateLibraryIds((ids) => withMembership(ids, list, [seriesId], on));
    setMembership(value);
    if (announce) {
      deps.toast({
        action: {
          label: 'Undo',
          onClick: () => {
            putBackOnUndo(seriesId);
            toggleList(seriesId, list);
          },
        },
        title: listMessage(announce, list, value),
      });
    }
    const send = () => actions.setInList({ list, seriesId, value });
    if (current) {
      void run(seriesId, [{ kind: 'list', list, value }], send).then((ok) => {
        if (!ok) {
          setMembership(!value);
        }
      });
      return;
    }
    void settled(send).then((result) => {
      if (!result.ok) {
        setMembership(!value);
        failureToast(result);
      }
    });
  };
