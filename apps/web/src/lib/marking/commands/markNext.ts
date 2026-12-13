import { episodeCode } from '@tvseri.es/schemas';

import { settled } from '@/lib/actions/settled';
import { markedMessage, WATCHING_AGAIN } from '../copy';
import { isWatched, nextEpisode } from '../progress';
import { libraryAfter, withMembership } from '../state';
import type { Core } from './core';
import type { Marks } from './marks';
import { stopFor } from './stopFor';

/**
 * Next up, Just now (the Remote's "Mark next"). Works on an unseeded show
 * too: the server finds Next up and the store picks it up when seeded.
 */
export const createMarkNext =
  (
    { actions, deps, failureToast, signedIn, store, view }: Core,
    { markOne }: Marks,
  ) =>
  async (seriesId: number) => {
    if (!signedIn()) {
      return null;
    }
    const current = view(seriesId);
    if (current) {
      const next = nextEpisode(current);
      if (next) {
        markOne(seriesId, next, episodeCode(next), 'page');
      }
      return next;
    }
    const result = await settled(() => actions.markNextEpisode({ seriesId }));
    if (!result.ok) {
      failureToast(result);
      return null;
    }
    // the show as the server has it after the write: the tile follows
    store.getState().seed(result.data.seed, JSON.stringify(result.data.seed));
    if (result.data.episode) {
      store.getState().countSaved(1);
      // a regular episode ended a stop made here (the API did, as Keep)
      const resumed =
        result.data.episode.seasonNumber > 0 &&
        store.getState().stopped[seriesId] === true;
      if (resumed) {
        stopFor(store, seriesId, [
          { kind: 'prefs', patch: { paused: 'keep' } },
        ]);
      }
      const marked = markedMessage({
        what: episodeCode(result.data.episode),
        when: 'Just now',
      });
      deps.toast({
        icon: 'eye',
        title: resumed ? `${marked} · ${WATCHING_AGAIN}` : marked,
      });
      // The seeded view holds the mark: its lists by the API's rule, so
      // a Next up that was the last one lands in Finished. Without it,
      // Next up is a regular episode: started, so its watchlist entry is
      // parked
      const seeded = view(seriesId);
      const episode = result.data.episode;
      store
        .getState()
        .updateLibraryIds((ids) =>
          seeded?.status && isWatched(seeded, episode)
            ? libraryAfter(ids, seriesId, seeded)
            : withMembership(
                withMembership(ids, 'inProgress', [seriesId], true),
                'watchlist',
                [seriesId],
                false,
              ),
        );
    }
    return result.data.episode;
  };
