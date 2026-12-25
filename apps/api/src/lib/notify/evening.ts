import type { SeriesFacts } from '@tvseri.es/schemas';
import {
  bingeDayOf,
  daysBetweenUtc,
  episodeKindOf,
  hasEndedStatus,
  isStopped,
  listedSeasonsAt,
  previousSeasonCount,
} from '@tvseri.es/utils';
import type { SeasonEpisode } from '@/lib/seasonEpisodes';

import { type NotifyShow, outAt, stateAt } from './shows';

/** After one 18:00, up to and including the next */
export type EveningWindow = Readonly<{ from: number; to: number }>;

type News = Readonly<{
  facts: SeriesFacts;
  season: number;
  /** The newest day it is about, `YYYY-MM-DD` */
  day: string;
}>;

export type EveningNews = News &
  (
    | Readonly<{
        what: 'starts';
        /** Its episodes out by now, and all TMDB lists */
        out: number;
        of: number;
        /** The rest come weekly: the air days' weekday, and the last one */
        weekly: Readonly<{ day: string; until: string | null }> | null;
      }>
    | Readonly<{
        what: 'complete';
        /** What the member hasn't seen of it */
        left: ReadonlyArray<Readonly<{ episode: number; season: number }>>;
      }>
    | Readonly<{
        what: 'episode';
        episodes: ReadonlyArray<number>;
        /** The last one of its season, or of the series */
        ends: 'season' | 'series' | null;
        /** The next one's air day, when it has one */
        next: string | null;
      }>
  );

const WEEK_DAYS = 7;

/** The days still to come when they are a week apart, the first a week on */
const weeklyOf = (
  { facts }: NotifyShow,
  season: number,
  episodes: ReadonlyArray<SeasonEpisode>,
  coming: ReadonlyArray<string>,
  day: string,
): Extract<EveningNews, { what: 'starts' }>['weekly'] => {
  const days = [day, ...coming];
  const isWeekly =
    coming.length > 1 &&
    days.every(
      (date, index) =>
        index === 0 ||
        daysBetweenUtc(days[index - 1] as string, date) === WEEK_DAYS,
    );
  if (!isWeekly) {
    return null;
  }
  const binge = bingeDayOf(episodes, {
    previousCount: previousSeasonCount(
      listedSeasonsAt(facts, Date.parse(day)),
      season,
    ),
    status: facts.status,
  });
  return { day, until: binge?.date ?? null };
};

/**
 * What an evening has to say about one series: something came out since the
 * evening before, and it is about the episode the member would watch next.
 *
 * - A season they wait for says one thing: that all of it is out.
 * - Its first episode, everything before it seen: the season starts.
 * - Its last, and they are behind: the season is complete.
 * - The very next one to watch: a new episode.
 *
 * Anything else is quiet: seen already, further on than they are, or the
 * weeks in the middle of a season they fell behind on.
 */
export const eveningNewsOf = (
  show: NotifyShow,
  { from, to }: EveningWindow,
): EveningNews | null => {
  const state = stateAt(show, to);
  const { nextUp } = state;
  if (!nextUp || state.snoozed || isStopped(state)) {
    return null;
  }
  const { facts } = show;
  const { season } = nextUp;
  const isOut = (airDate: string) =>
    airDate !== '' && outAt(airDate, facts.networks) <= to;
  const isNew = (airDate: string) =>
    isOut(airDate) && outAt(airDate, facts.networks) > from;

  const episodes = show.seasons.get(season) ?? [];
  const open = new Set(
    state.unwatched
      .filter((ref) => ref.season === season)
      .map((ref) => ref.episode),
  );
  const fresh = episodes.filter(
    (episode) => isNew(episode.airDate) && open.has(episode.episodeNumber),
  );
  const coming = [
    ...new Set(
      episodes
        .map((episode) => episode.airDate)
        .filter((airDate) => airDate !== '' && !isOut(airDate)),
    ),
  ].sort();
  const allOutDay = state.allOut.get(season)?.since;
  const isComplete = Boolean(allOutDay && isNew(allOutDay));
  const complete = (): EveningNews => ({
    day: allOutDay as string,
    facts,
    left: state.unwatched.filter((ref) => ref.season === season),
    season,
    what: 'complete',
  });

  if (show.prefs.waitSeason?.season === season) {
    return isComplete ? complete() : null;
  }
  const first = fresh[0];
  const isNextUp = first?.episodeNumber === nextUp.episode;
  const newest = fresh.at(-1)?.airDate ?? '';
  if (
    first &&
    isNextUp &&
    episodeKindOf(
      { episodeNumber: first.episodeNumber, seasonNumber: season },
      facts.seasons,
    ) === 'season-premiere'
  ) {
    return {
      day: newest,
      facts,
      of: episodes.length,
      out: episodes.filter((episode) => isOut(episode.airDate)).length,
      season,
      weekly: weeklyOf(show, season, episodes, coming, newest),
      what: 'starts',
    };
  }
  if (isComplete && open.size > fresh.length) {
    return complete();
  }
  if (!first || !isNextUp) {
    return null;
  }
  return {
    day: newest,
    ends: isComplete
      ? hasEndedStatus(facts.status)
        ? 'series'
        : 'season'
      : null,
    episodes: fresh.map((episode) => episode.episodeNumber),
    facts,
    next: coming[0] ?? null,
    season,
    what: 'episode',
  };
};

/** The most to watch leads: a complete season, one that starts, an episode */
const RANK = { complete: 0, episode: 2, starts: 1 } as const;

/** The evening's news, the most worth saying first; the shows' own order after that */
export const eveningNews = (
  shows: ReadonlyArray<NotifyShow>,
  window: EveningWindow,
): EveningNews[] =>
  shows
    .flatMap((show) => eveningNewsOf(show, window) ?? [])
    .sort((a, b) => RANK[a.what] - RANK[b.what]);
