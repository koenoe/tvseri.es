/**
 * A service that never heard an episode's end (watched offline, or an app
 * that stops reporting near the credits) keeps it unfinished. When a later
 * episode of the show was started after it, the viewer most likely did
 * finish it: the review list suggests it, and only the viewer marks it.
 */

/** One play of one show at the service, matched to TMDB's numbering */
export type ShowPlay = Readonly<{
  episodeNumber: number;
  /** Played to the end, by the service's own progress */
  finished: boolean;
  /** The service's id for the play: the review list remembers it by this */
  key: string;
  seasonNumber: number;
  /** Epoch ms of the play's latest event */
  watchedAt: number;
}>;

export type EpisodeNumber = Readonly<{
  episodeNumber: number;
  seasonNumber: number;
}>;

export type LooksWatched = Readonly<{
  /** The nearest later episode started after it, for "you started episode 3 after it" */
  after: EpisodeNumber;
  key: string;
}>;

/** TMDB order: season, then episode */
const compare = (a: EpisodeNumber, b: EpisodeNumber) =>
  a.seasonNumber - b.seasonNumber || a.episodeNumber - b.episodeNumber;

/** Specials sit outside the order: they never suggest, nor are suggested */
const isRegular = (play: ShowPlay) => play.seasonNumber > 0;

/**
 * `plays`: one show's plays in any order. An unfinished regular episode is
 * suggested when a later regular episode has a play strictly after it, and
 * no play of the episode itself was finished.
 */
export function looksWatched(
  plays: ReadonlyArray<ShowPlay>,
): ReadonlyArray<LooksWatched> {
  const regular = plays.filter(isRegular);
  const finished = regular.filter((play) => play.finished);
  return regular.flatMap((play) => {
    if (play.finished || finished.some((done) => compare(done, play) === 0)) {
      return [];
    }
    const [nearest] = regular
      .filter(
        (later) => compare(later, play) > 0 && later.watchedAt > play.watchedAt,
      )
      .sort(compare);
    return nearest
      ? [
          {
            after: {
              episodeNumber: nearest.episodeNumber,
              seasonNumber: nearest.seasonNumber,
            },
            key: play.key,
          },
        ]
      : [];
  });
}
