import { CATCHING_UP_MIN } from '@tvseri.es/constants';
import {
  type AlmostDoneItem,
  type CatchingUpItem,
  episodeCode,
} from '@tvseri.es/schemas';

import { type CountedSeason, seasonBounds } from '../series/episodeKind';
import type { ShowProgress } from '../series/progress';

/*
 * Almost done's and Catching up's rows from a show's progress, its seasons
 * and which are all out alone: no facts, no clock. The web's profile lanes
 * run these on the marking store, so this module stays light (it must not
 * import the aired rule) and apart from `place.ts`, which every page with
 * marking controls bundles whole.
 */

/** What both rows read: the progress, the seasons and which are all out */
type PlaceInput = Readonly<{
  progress: Pick<ShowProgress, 'nextUp' | 'open'>;
  seasons: ReadonlyArray<CountedSeason>;
  allOut: Pick<ReadonlySet<number>, 'has'>;
}>;

/** Almost done's most: one or two episodes from a season's end */
export const ALMOST_DONE_MAX = 2;

/** What Almost done's row says of where the viewer is in a show */
export type AlmostDonePlace = Pick<
  AlmostDoneItem,
  | 'code'
  | 'episodeNumbers'
  | 'firstEpisodeNumber'
  | 'season'
  | 'seasonTotal'
  | 'toGo'
  | 'unwatchedEpisodes'
>;

/**
 * Almost done: the next episode's season is all out and only one or two of
 * it are open. Null otherwise (nothing open, a season still airing, more
 * to go), so the overview and a client moving a row after a mark agree.
 */
export const almostDonePlaceOf = ({
  allOut,
  progress,
  seasons,
}: PlaceInput): AlmostDonePlace | null => {
  const next = progress.nextUp;
  if (!next || !allOut.has(next.seasonNumber)) {
    return null;
  }
  const season = next.seasonNumber;
  const left = progress.open.filter((ref) => ref.seasonNumber === season);
  if (left.length > ALMOST_DONE_MAX) {
    return null;
  }
  const { count, first, episodeNumbers } = seasonBounds(seasons, season);
  return {
    code: episodeCode(next),
    ...(episodeNumbers && { episodeNumbers }),
    ...(first === 1 ? {} : { firstEpisodeNumber: first }),
    season,
    seasonTotal: count,
    toGo: left.length,
    unwatchedEpisodes: left.map((ref) => ref.episodeNumber),
  };
};

/** The waiting episodes a Catching up row is sent, from the first */
export const CATCHING_UP_RUN = 8;

/** What Catching up's row says of the episodes waiting */
export type CatchingUpRun = Pick<
  CatchingUpItem,
  'episodes' | 'lastWaiting' | 'nextUp' | 'waiting'
>;

/**
 * Catching up: `CATCHING_UP_MIN` or more aired episodes open, unless Almost
 * done says it first (one block a show). The first `CATCHING_UP_RUN` of
 * them, Next up, the last and the count; null when the show isn't catching
 * up.
 */
export const catchingUpRunOf = (input: PlaceInput): CatchingUpRun | null => {
  const { open, nextUp } = input.progress;
  if (!nextUp || open.length < CATCHING_UP_MIN || almostDonePlaceOf(input)) {
    return null;
  }
  const last = open.at(-1) ?? nextUp;
  return {
    episodes: open.slice(0, CATCHING_UP_RUN).map((ref) => episodeCode(ref)),
    lastWaiting: episodeCode(last),
    nextUp: episodeCode(nextUp),
    waiting: open.length,
  };
};
