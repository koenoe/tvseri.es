import { episodeCode, type UpNextItem } from '@tvseri.es/schemas';
import {
  episodeMinutes,
  episodePosition,
  minutesFor,
  type UpNextPlace,
  upNextPlaceOf,
} from '@tvseri.es/utils';

import { lastWatchIn } from './lastWatch';
import { placementOf, progressOf } from './progress';
import { type ServerSeason, withServerSeason } from './serverSeason';
import type { SeriesBase } from './types';

/** "Last watched" by the one rule (`lastWatchOf`): the newest dated regular watch */
export function lastWatched(view: SeriesBase) {
  const last = lastWatchIn(view);
  return {
    at: last?.watchedAt ?? null,
    code: last ? episodeCode(last) : null,
    source: last?.source,
  };
}

/**
 * What a show's Up next item proves for the overview's other lanes
 * (Catching up, Almost done), which list only shows Up next lists too: the
 * seasons all out, its season's counts and that season's minutes
 */
export type UpNextProof = Readonly<{
  allOutSeasons: ReadonlyArray<number>;
  season: ServerSeason;
  seasonRuntimes?: ReadonlyArray<number>;
}>;

export const upNextProofOf = (item: UpNextItem): UpNextProof => ({
  allOutSeasons: item.allOutSeasons ?? [],
  season: {
    // done and to watch are the season's aired episodes; an older answer
    // without `seasonDone` proves its own episode at least
    airedCount: Math.max(
      episodePosition(item, item.episode),
      (item.seasonDone ?? 0) + item.toWatch,
    ),
    episodeCount: item.seasonTotal,
    firstEpisodeNumber: item.firstEpisodeNumber,
    ...(item.episodeNumbers && { episodeNumbers: item.episodeNumbers }),
    seasonNumber: item.season,
  },
  ...(item.seasonRuntimes && { seasonRuntimes: item.seasonRuntimes }),
});

/** The view with the season the item proves raised to its counts */
export const withProvenSeason = (
  view: SeriesBase,
  proof: UpNextProof | undefined,
): SeriesBase => (proof ? withServerSeason(view, proof.season) : view);

const PLACE_KEYS = [
  'code',
  'firstEpisodeNumber',
  'isLatest',
  'lastWatchedAt',
  'lastWatchedCode',
  'lastWatchedSource',
  'seasonDone',
  'seasonFinale',
  'seasonTotal',
  'seasonWatched',
  'toWatch',
] as const;

/**
 * The item already says all of this: nothing to redraw (an older answer
 * without `seasonDone` says nothing of it)
 */
const says = (
  item: UpNextItem,
  live: UpNextPlace &
    Pick<UpNextItem, 'lastWatchedAt' | 'lastWatchedCode' | 'lastWatchedSource'>,
) =>
  item.episodeNumbers?.join() === live.episodeNumbers?.join() &&
  PLACE_KEYS.every(
    (key) =>
      item[key] === live[key] ||
      (key === 'seasonDone' && item.seasonDone === undefined),
  );

/**
 * An Up next item (`GET /me/overview`) as the marking store has the show
 * now, by the overview's rules: the show stays while it is In progress
 * (`placementOf`), on its first open aired episode with that season's
 * counts, Latest episode and Season finale (`upNextPlaceOf`) and Last
 * watched (`lastWatchOf`). So a mark anywhere in the tab (the eye, the
 * Remote, the show page) moves it on, an unmark or an Undo moves it back,
 * and a mark elsewhere in the season recounts it. The season's aired count
 * is at least what the item proves (`upNextProofOf`), so a seed that agrees
 * returns the item itself and a warm-up never redraws it. `null` when the
 * show leaves Up next, as it does on the next load.
 */
export function liveUpNext(
  item: UpNextItem,
  view: SeriesBase | undefined,
): UpNextItem | null {
  // not seeded, or its marks failed to load: no evidence
  if (!view || view.unavailable) {
    return item;
  }
  const seen = withProvenSeason(view, upNextProofOf(item));
  if (!placementOf(seen)?.inProgress) {
    return null;
  }
  const progress = progressOf(seen);
  const place = upNextPlaceOf({
    allOut: new Set(item.allOutSeasons),
    progress,
    seasons: seen.seasons,
  });
  if (!place) {
    return null;
  }
  const last = lastWatched(view);
  const sameEpisode = place.code === item.code;
  const sameLastWatch =
    last.at === item.lastWatchedAt && last.code === item.lastWatchedCode;
  const lastWatchedSource = sameLastWatch
    ? (last.source ?? item.lastWatchedSource)
    : last.source;
  const live = {
    ...place,
    // marks never change which episode aired last; the overview may know
    // of a later season the seed doesn't
    isLatest: sameEpisode ? item.isLatest : place.isLatest,
    lastWatchedAt: last.at,
    lastWatchedCode: last.code,
    lastWatchedSource,
  };
  if (says(item, live)) {
    return item;
  }
  // Time by the overview's rule (each episode's own runtime), from the
  // season's minutes it sent; another season's aren't known here: nothing
  const sameSeason =
    place.season === item.season && item.seasonRuntimes !== undefined;
  const runtimes = sameSeason ? { [item.season]: item.seasonRuntimes } : {};
  const left = progress.open
    .filter((ref) => ref.seasonNumber === place.season)
    .map((ref) => ({ episode: ref.episodeNumber, season: ref.seasonNumber }));
  // The season's first number is the next episode's season's (absent: 1).
  // The comeback ("All 10 out today") stays while the wait it ended is
  // still kept for that season: a watch in it ends the wait (`waitEndedBy`)
  const {
    allOutOn,
    firstEpisodeNumber: _,
    episodeNumbers: _listing,
    lastWatchedSource: _source,
    ...rest
  } = item;
  const back = view.prefs?.waitSeason?.season === place.season;
  return {
    ...rest,
    ...(allOutOn && back && { allOutOn }),
    ...live,
    ...(lastWatchedSource && { lastWatchedSource }),
    // the episode's own date and title, while it is still the one
    airDate: sameEpisode ? item.airDate : undefined,
    episodeTitle: sameEpisode ? item.episodeTitle : undefined,
    // "Next season TBA" is the show's state on a finale; a new finale keeps it
    nextSeasonTba: place.seasonFinale && item.nextSeasonTba,
    runtime: sameSeason
      ? episodeMinutes(
          runtimes,
          { episode: place.episode, season: place.season },
          null,
        )
      : null,
    seasonRuntimes: sameSeason ? item.seasonRuntimes : undefined,
    timeLeftMinutes: sameSeason ? minutesFor(left, runtimes, null) : null,
  };
}
