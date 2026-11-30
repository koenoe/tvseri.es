import {
  type createEpisodeMatcher,
  seriesCandidateOf,
} from '@tvseri.es/import';
import { type ConnectionService, syncTagPrefix } from '@tvseri.es/schemas';

import type { StoredSync, UnfinishedPlay } from '@/lib/db/connections';
import { addUnresolved } from '@/lib/db/connections/unresolved';
import { getWatchedEpisodeKeys } from '@/lib/db/watched';
import { EPISODE_SK, episodeSk } from '@/lib/db/watched/keys';

import { looksWatched, type ShowPlay } from './looksWatched';

/**
 * The sync's side of "looks watched": the unfinished plays it has read wait
 * on the run (`StoredSync.unfinished`) until a page brings a play of the
 * same show, then the rule (./looksWatched.ts) runs over them, this page's
 * plays and the episodes the service's syncs already wrote. A suggestion
 * goes to the review list; nothing is ever written here.
 */

/** Waiting plays kept from run to run, newest first: an abandoned show's leave in time */
const MAX_UNFINISHED = 50;

type Match = ReturnType<typeof createEpisodeMatcher>['match'];

/** A page's entry matched to a regular or special episode */
export type PagePlay = UnfinishedPlay & Readonly<{ finished: boolean }>;

type Suggested = Pick<
  StoredSync,
  'unfinished' | 'unresolved' | 'unresolvedOverflow'
>;

/** The play as it waits on the run */
const waitingOf = (play: UnfinishedPlay): UnfinishedPlay => ({
  episodeNumber: play.episodeNumber,
  key: play.key,
  row: play.row,
  seasonNumber: play.seasonNumber,
  seriesId: play.seriesId,
  watchedAt: play.watchedAt,
});

const toShowPlay = (play: UnfinishedPlay, finished: boolean): ShowPlay => ({
  episodeNumber: play.episodeNumber,
  finished,
  key: play.key,
  seasonNumber: play.seasonNumber,
  watchedAt: play.watchedAt,
});

/** The episodes of `seriesIds` the service's syncs (and its review picks) wrote, as finished plays */
const serviceMarks = (
  marks: ReadonlyMap<
    string,
    Readonly<{ importId: string | null; watchedAt: number | null }>
  >,
  service: ConnectionService,
): ReadonlyArray<ShowPlay & Readonly<{ seriesId: number }>> =>
  [...marks].flatMap(([sk, mark]) => {
    const parts = EPISODE_SK.exec(sk);
    if (
      !parts ||
      mark.watchedAt === null ||
      !mark.importId?.startsWith(syncTagPrefix(service))
    ) {
      return [];
    }
    return [
      {
        episodeNumber: Number(parts[3]),
        finished: true,
        key: sk,
        seasonNumber: Number(parts[2]),
        seriesId: Number(parts[1]),
        watchedAt: mark.watchedAt,
      },
    ];
  });

/**
 * After the page's writes landed (its finished plays are marks by now).
 * `stale`: the run lost its claim.
 */
export const suggestUnfinished = async (
  run: Readonly<{
    /** The viewer's Not this show, read when the run began */
    isNotThisShow: (serviceTitle: string, seriesId: number) => boolean;
    service: ConnectionService;
    userId: string;
  }>,
  sync: StoredSync,
  plays: ReadonlyArray<PagePlay>,
  match: Match,
  now: number,
): Promise<Suggested | 'stale'> => {
  const { service, userId } = run;
  const finishedNow = new Set(
    plays.filter((play) => play.finished).map(({ key }) => key),
  );
  // This page's reading of a play wins over the one carried
  const waiting = new Map<string, UnfinishedPlay>();
  for (const play of [
    ...plays.filter((play) => !play.finished),
    ...(sync.unfinished ?? []),
  ]) {
    if (
      play.seasonNumber > 0 &&
      !finishedNow.has(play.key) &&
      !waiting.has(play.key) &&
      // A play that waited from before the viewer said its title is not
      // the show: no longer evidence for it, nor to be suggested
      !run.isNotThisShow(play.row.title, play.seriesId)
    ) {
      waiting.set(play.key, waitingOf(play));
    }
  }
  let { unresolved, unresolvedOverflow } = sync;
  // Only a show this page played can have gained a later play
  const shows = [...new Set(plays.map(({ seriesId }) => seriesId))].filter(
    (id) => [...waiting.values()].some(({ seriesId }) => seriesId === id),
  );
  const marks =
    shows.length > 0
      ? await getWatchedEpisodeKeys(userId, shows)
      : new Map<string, never>();
  const marked = serviceMarks(marks, service);
  for (const seriesId of shows) {
    const ofShow = <T extends Readonly<{ seriesId: number }>>(
      list: ReadonlyArray<T>,
    ) => list.filter((play) => play.seriesId === seriesId);
    const pending = ofShow([...waiting.values()]);
    // Watched here by any means: nothing to suggest, ever
    for (const play of pending) {
      if (
        marks.has(episodeSk(seriesId, play.seasonNumber, play.episodeNumber))
      ) {
        waiting.delete(play.key);
      }
    }
    const suggestions = looksWatched([
      ...pending.map((play) => toShowPlay(play, false)),
      // The page's unfinished plays wait in `pending` already
      ...ofShow(plays)
        .filter((play) => play.finished)
        .map((play) => toShowPlay(play, true)),
      ...ofShow(marked),
    ]);
    for (const { after, key } of suggestions) {
      const play = waiting.get(key);
      if (!play) {
        continue;
      }
      // Exactly its episode: a lookup, no search
      const result = await match({
        ...play.row,
        episodeNumber: play.episodeNumber,
        seasonNumber: play.seasonNumber,
        seriesId,
      });
      if (result.kind !== 'matched') {
        continue;
      }
      const added = await addUnresolved(
        userId,
        service,
        sync,
        {
          key,
          problem: {
            after,
            episode: {
              episodeNumber: result.episode.episodeNumber,
              seasonNumber: result.seasonNumber,
              title: result.episode.title ?? '',
            },
            kind: 'looks-watched',
            series: seriesCandidateOf(result.tvSeries),
          },
          row: play.row,
          watchedAt: play.watchedAt,
        },
        now,
      );
      if (added === 'stale') {
        return 'stale';
      }
      if (added === 'added') {
        unresolved += 1;
      } else if (added === 'full') {
        unresolvedOverflow += 1;
      }
      // Known (open, skipped or resolved) or kept: asked once
      waiting.delete(key);
    }
  }
  const unfinished = [...waiting.values()]
    .sort((a, b) => b.watchedAt - a.watchedAt)
    .slice(0, MAX_UNFINISHED);
  return { unfinished, unresolved, unresolvedOverflow };
};
