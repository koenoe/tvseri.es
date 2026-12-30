import type { AlmostDoneItem } from '@tvseri.es/schemas';
import {
  type AlmostDonePlace,
  almostDonePlaceOf,
  minutesFor,
} from '@tvseri.es/utils';

import { placementOf, progressOf } from '@/lib/marking/progress';
import type { SeriesBase } from '@/lib/marking/types';
import { type UpNextProof, withProvenSeason } from '@/lib/marking/upNext';

/** The row already says all of this: nothing to redraw */
const says = (item: AlmostDoneItem, place: AlmostDonePlace) =>
  item.code === place.code &&
  item.episodeNumbers?.join() === place.episodeNumbers?.join() &&
  item.firstEpisodeNumber === place.firstEpisodeNumber &&
  item.season === place.season &&
  item.seasonTotal === place.seasonTotal &&
  item.toGo === place.toGo &&
  item.unwatchedEpisodes.join() === place.unwatchedEpisodes.join();

/**
 * An Almost done item (`GET /me/overview`) as the marking store has the show
 * now, by the overview's rule (`almostDonePlaceOf`): the show stays while it
 * is In progress and its next episode's season is all out with one or two
 * open, so a mark moves the row on and an unmark or an Undo moves it back,
 * wherever in the tab it was made. The show's Up next item (`proof`) says
 * which seasons are all out (the row's own season is) and proves its
 * season's counts, so a seed that agrees returns the item itself and a
 * warm-up never redraws it. The time left is summed from Up next's minutes
 * for that season; none for another. `null` when the show leaves Almost
 * done, as it does on the next load.
 */
export function liveAlmostDone(
  item: AlmostDoneItem,
  view: SeriesBase | undefined,
  proof: UpNextProof | undefined,
): AlmostDoneItem | null {
  // not seeded, or its marks failed to load: no evidence
  if (!view || view.unavailable) {
    return item;
  }
  const seen = withProvenSeason(view, proof);
  if (!placementOf(seen)?.inProgress) {
    return null;
  }
  const place = almostDonePlaceOf({
    allOut: new Set([...(proof?.allOutSeasons ?? []), item.season]),
    progress: progressOf(seen),
    seasons: seen.seasons,
  });
  if (!place) {
    return null;
  }
  if (says(item, place)) {
    return item;
  }
  const minutes =
    proof?.seasonRuntimes && proof.season.seasonNumber === place.season
      ? { [place.season]: proof.seasonRuntimes }
      : undefined;
  const { firstEpisodeNumber: _, episodeNumbers: _listing, ...rest } = item;
  return {
    ...rest,
    ...place,
    timeLeftMinutes: minutes
      ? minutesFor(
          place.unwatchedEpisodes.map((episode) => ({
            episode,
            season: place.season,
          })),
          minutes,
          null,
        )
      : null,
  };
}
