import type { EpisodeRef } from '@tvseri.es/schemas';
import {
  type CatchingUpItem,
  episodeCode,
  parseEpisodeCode,
} from '@tvseri.es/schemas';
import {
  type CatchingUpRun,
  catchingUpRunOf,
  episodeMinutes,
} from '@tvseri.es/utils';
import { placementOf, progressOf } from '@/lib/marking/progress';
import { withServerSeason } from '@/lib/marking/serverSeason';
import type { SeriesBase } from '@/lib/marking/types';
import { type UpNextProof, withProvenSeason } from '@/lib/marking/upNext';

import { minutesLeftWithout } from '@/lib/profile/runway';

const rank = (ref: EpisodeRef) =>
  ref.seasonNumber * 100_000 + ref.episodeNumber;

const rankOf = (code: string | undefined) => {
  const ref = parseEpisodeCode(code ?? '');
  return ref ? rank(ref) : null;
};

/**
 * The view with every season the row's codes reach (its eight and the last
 * waiting) aired at least up to its last code there: a seed a day old lags
 * on release day, most often in an airing season past the eight. A season
 * the seed doesn't list is left to Up next's proof.
 */
function withSentCodes(view: SeriesBase, item: CatchingUpItem): SeriesBase {
  let seen = view;
  const proven = item.lastWaiting
    ? [...item.episodes, item.lastWaiting]
    : item.episodes;
  for (const code of proven) {
    const ref = parseEpisodeCode(code);
    const season = seen.seasons.find(
      (candidate) => candidate.seasonNumber === ref?.seasonNumber,
    );
    if (ref && season) {
      const airedCount =
        ref.episodeNumber - (season.firstEpisodeNumber ?? 1) + 1;
      seen = withServerSeason(seen, {
        airedCount,
        episodeCount: airedCount,
        firstEpisodeNumber: season.firstEpisodeNumber,
        seasonNumber: ref.seasonNumber,
      });
    }
  }
  return seen;
}

/** Each episode's minutes the tab knows: the row's own, and Up next's season */
function minutesKnown(item: CatchingUpItem, proof: UpNextProof | undefined) {
  const sent = new Map(
    item.episodes.map((code, index) => [code, item.episodeRuntimes[index]]),
  );
  const season = proof?.seasonRuntimes && proof.season.seasonNumber;
  return (ref: EpisodeRef): number | null => {
    const own = sent.get(episodeCode(ref));
    if (own) {
      return own;
    }
    return proof?.seasonRuntimes && ref.seasonNumber === season
      ? episodeMinutes(
          { [season]: proof.seasonRuntimes },
          { episode: ref.episodeNumber, season },
          null,
        )
      : null;
  };
}

/**
 * The minutes the waiting episodes take: summed when the tab knows each
 * one's, else the row's less the codes sent that got a mark since, while
 * nothing else changed (nothing before them open again, as many after them
 * open as were); none otherwise
 */
function runtimeMinutesOf(
  item: CatchingUpItem,
  open: ReadonlyArray<EpisodeRef>,
  proof: UpNextProof | undefined,
): number | null {
  const minutesOf = minutesKnown(item, proof);
  const each = open.map(minutesOf);
  if (each.every((minutes) => minutes !== null)) {
    return each.reduce<number>((sum, minutes) => sum + (minutes ?? 0), 0);
  }
  const openCodes = new Set(open.map((ref) => episodeCode(ref)));
  const sent = new Set(item.episodes);
  const last = rankOf(item.episodes.at(-1)) ?? 0;
  const reopened = open.some(
    (ref) => rank(ref) < last && !sent.has(episodeCode(ref)),
  );
  const after = open.filter((ref) => rank(ref) > last).length;
  if (reopened || after !== item.waiting - item.episodes.length) {
    return null;
  }
  const marked = item.episodes.flatMap((code, index) =>
    openCodes.has(code) ? [] : [index],
  );
  return minutesLeftWithout(item, marked);
}

/**
 * Premiered "out" is a later season than Next up's: Next up reaching it
 * takes it away (a premiere still to come stays)
 */
const runwayAfter = (item: CatchingUpItem, nextUp: string) => {
  const runway = item.runway;
  const next = parseEpisodeCode(nextUp);
  return runway?.state === 'out' && next && next.seasonNumber >= runway.season
    ? null
    : runway;
};

const sameRun = (item: CatchingUpItem, run: CatchingUpRun) =>
  // an older answer doesn't say its last
  (item.lastWaiting === undefined || item.lastWaiting === run.lastWaiting) &&
  item.nextUp === run.nextUp &&
  item.waiting === run.waiting &&
  item.episodes.join() === run.episodes.join();

/**
 * A Catching up item (`GET /me/overview`) as the marking store has the show
 * now, by the overview's rule (`catchingUpRunOf`): the show stays while it
 * is In progress with three or more aired episodes open and Almost done
 * doesn't list it, its run the first eight of them. So a mark anywhere in
 * the tab moves the run on, an unmark or an Undo moves it back, and a show
 * that ends up one or two from a season's end leaves (the next overview
 * lists it in Almost done). The show's Up next item (`proof`) says which
 * seasons are all out and proves its season's counts, and the codes sent
 * (the last waiting too) prove theirs, so a seed that agrees returns the
 * item itself and a warm-up never redraws it (an older answer without the
 * last waiting can, on a day-old seed of a season past the eight). Minutes follow where the tab knows them
 * (`runtimeMinutesOf`). `null` when the show leaves Catching up, as it does
 * on the next load.
 */
export function liveCatchingUp(
  item: CatchingUpItem,
  view: SeriesBase | undefined,
  proof: UpNextProof | undefined,
): CatchingUpItem | null {
  // not seeded, or its marks failed to load: no evidence
  if (!view || view.unavailable) {
    return item;
  }
  const seen = withSentCodes(withProvenSeason(view, proof), item);
  if (!placementOf(seen)?.inProgress) {
    return null;
  }
  const progress = progressOf(seen);
  const run = catchingUpRunOf({
    allOut: new Set(proof?.allOutSeasons),
    progress,
    seasons: seen.seasons,
  });
  if (!run) {
    return null;
  }
  const runway = runwayAfter(item, run.nextUp);
  if (sameRun(item, run) && runway === item.runway) {
    return item;
  }
  const minutesOf = minutesKnown(item, proof);
  return {
    ...item,
    ...run,
    episodeRuntimes: run.episodes.map((code) => {
      const ref = parseEpisodeCode(code);
      return (ref && minutesOf(ref)) ?? 0;
    }),
    runtimeMinutes: runtimeMinutesOf(item, progress.open, proof),
    runway,
  };
}

/**
 * Is the server's item out of date against the show's settled marks (the
 * store's `base`)? When the show left Catching up, the marks used up every
 * episode the API sent (the run goes on from the store meanwhile, without
 * runtimes), or an episode before the codes sent is open again (an Undo
 * after a refresh). Not sooner: a refresh puts the server's item ahead of
 * the store.
 */
export function needsFreshRun(
  item: CatchingUpItem,
  view: SeriesBase | undefined,
  proof: UpNextProof | undefined,
): boolean {
  const live = liveCatchingUp(item, view, proof);
  if (live === item) {
    return false;
  }
  if (live === null) {
    return true;
  }
  const first = rankOf(item.episodes[0]) ?? 0;
  return (
    !item.episodes.some((code) => live.episodes.includes(code)) ||
    (rankOf(live.episodes[0]) ?? 0) < first
  );
}
