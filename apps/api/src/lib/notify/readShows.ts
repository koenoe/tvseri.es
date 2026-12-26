import type { ListItem, SeriesFacts } from '@tvseri.es/schemas';
import {
  addDaysUtc,
  createLimiter,
  DAY_MS,
  todayUtc,
  type WatchedEpisode,
} from '@tvseri.es/utils';

import { getAllListItems } from '@/lib/db/list';
import { EMPTY_PREFS, getAllSeriesPrefs } from '@/lib/db/prefs';
import { followedShows, readInProgress, readWatchlist } from '@/lib/followed';
import { readShowItems } from '@/lib/rollups';
import { type SeasonEpisode, seasonEpisodes } from '@/lib/seasonEpisodes';
import { getSeriesFacts } from '@/lib/seriesFacts';
import { TMDB_CONCURRENCY } from '@/lib/upstream/budget';
import { readWaitingFor } from '@/lib/waitingFor';
import { orLeaveOut } from '@/utils/orLeaveOut';

import { type NotifyShow, stateAt } from './shows';

/** A finished series stays in the read this long after its last watch */
const JUST_FINISHED_MS = 7 * DAY_MS;

type Season = ReadonlyMap<number, ReadonlyArray<SeasonEpisode>>;

const NO_SEASONS: Season = new Map();

/**
 * The facts' last and next episode by the season's own days. TMDB moves them
 * on hours after a day begins, and the facts are kept for a day, so a season
 * that came out at once would still read as one episode this evening.
 */
export const withSeasonDays = (
  facts: SeriesFacts,
  season: number,
  episodes: ReadonlyArray<SeasonEpisode>,
  now: number,
): SeriesFacts => {
  const today = todayUtc(now);
  const refs = episodes
    .filter((episode) => episode.airDate)
    .map(({ airDate, episodeNumber, episodeType }) => ({
      airDate,
      episodeNumber,
      ...((episodeType === 'finale' || episodeType === 'mid-season') && {
        episodeType,
      }),
      runtime: null,
      seasonNumber: season,
    }));
  const last = refs.filter(({ airDate }) => airDate <= today).at(-1);
  const next = refs.find(({ airDate }) => airDate > today);
  const known = facts.lastEpisodeToAir;
  if (
    !last ||
    (known &&
      (known.seasonNumber > season ||
        (known.seasonNumber === season &&
          known.episodeNumber >= last.episodeNumber)))
  ) {
    return facts;
  }
  const after = facts.nextEpisodeToAir;
  return {
    ...facts,
    lastEpisodeToAir: last,
    nextEpisodeToAir:
      next ?? (after && after.seasonNumber > season ? after : null),
  };
};

/** Something of it is out about now, or `ahead` days on: worth a season's read */
const isAround = (facts: SeriesFacts, now: number, ahead: number) => {
  const from = addDaysUtc(todayUtc(now), -4);
  const to = addDaysUtc(todayUtc(now), ahead);
  return [facts.lastEpisodeToAir, facts.nextEpisodeToAir].some(
    (episode) =>
      episode?.airDate && episode.airDate >= from && episode.airDate <= to,
  );
};

const readSeason = async (show: NotifyShow, now: number, ahead: number) => {
  // As of the last day asked about: a season that starts by then is the one
  const { nextUp } = stateAt(show, now + ahead * DAY_MS);
  if (!nextUp || !isAround(show.facts, now, ahead)) {
    return show;
  }
  const { season } = nextUp;
  const episodes = (
    await orLeaveOut('Notify: season', () =>
      seasonEpisodes(show.facts.id, [season]),
    )
  )?.get(season);
  return episodes
    ? {
        ...show,
        facts: withSeasonDays(show.facts, season, episodes, now),
        seasons: new Map([[season, episodes]]),
      }
    : show;
};

/**
 * The series a member could be told about: those their calendar follows, and
 * what they finished this week. Favourites come along: a message about one
 * they love has no heart to press.
 */
export const readNotifyShows = async (
  userId: string,
  now: number,
  /** Days from now that count as about now */
  ahead = 1,
): Promise<
  Readonly<{
    favourites: ReadonlySet<number>;
    /** Every series they finished, the latest first */
    finished: ReadonlyArray<ListItem>;
    shows: NotifyShow[];
  }>
> => {
  const [tracked, saved, waiting, prefs, watchedList, favourites] =
    await Promise.all([
      readInProgress(userId),
      readWatchlist(userId),
      readWaitingFor(userId, now),
      getAllSeriesPrefs(userId),
      getAllListItems({ listId: 'WATCHED', sortDirection: 'desc', userId }),
      getAllListItems({ listId: 'FAVORITES', userId }),
    ]);
  const justFinished = watchedList
    .filter((item) => (item.createdAt ?? 0) > now - JUST_FINISHED_MS)
    .map((item) => item.id);
  const ids = [
    ...new Set([
      ...followedShows({
        finished: waiting.waitingFor.items,
        inProgress: tracked.map((item) => item.id),
        prefs,
        watchlist: saved.map((item) => item.id),
      }).map((show) => show.seriesId),
      ...justFinished,
    ]),
  ];
  const [facts, items] = await Promise.all([
    getSeriesFacts(ids),
    readShowItems(userId, ids),
  ]);
  const limit = createLimiter(TMDB_CONCURRENCY);
  const shows = await Promise.all(
    ids.flatMap((id) => {
      const showFacts = facts.get(id);
      const watched: ReadonlyArray<WatchedEpisode> | undefined = items.get(id);
      // Unknown isn't unwatched: a series that can't be read says nothing
      return showFacts && watched
        ? [
            limit(() =>
              readSeason(
                {
                  facts: showFacts,
                  prefs: prefs.get(id) ?? EMPTY_PREFS,
                  seasons: NO_SEASONS,
                  watched,
                },
                now,
                ahead,
              ),
            ),
          ]
        : [];
    }),
  );
  return {
    favourites: new Set(favourites.map((item) => item.id)),
    finished: watchedList,
    shows,
  };
};
