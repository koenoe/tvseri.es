import type { NotificationSettings } from '@tvseri.es/schemas';
import {
  buildBackdropImageUrl,
  buildPosterImageUrl,
  buildStillImageUrl,
  DAY_MS,
  isOver,
  isStopped,
} from '@tvseri.es/utils';

import type { SeasonEpisode } from '@/lib/seasonEpisodes';

import { type EveningNews, eveningNewsOf } from './evening';
import { withSeasonDays } from './readShows';
import { type NotifyShow, outAt, stateAt } from './shows';
import { nextSlot, type Slot } from './slots';

type Next = NotificationSettings['next'];
type Followed = NotificationSettings['art']['followed'];

type OfSeries = Pick<NotifyShow, 'facts'>;

const posterOf = ({ facts }: OfSeries) =>
  facts.posterPath ? buildPosterImageUrl(facts.posterPath) : '';

const backdropOf = ({ facts }: OfSeries) =>
  facts.backdropPath ? buildBackdropImageUrl(facts.backdropPath) : '';

const seriesOf = (show: OfSeries) => ({
  posterImage: posterOf(show),
  seriesId: show.facts.id,
  title: show.facts.title,
});

/** One for New seasons, one for New episodes */
const FOLLOWED = 2;

/** The first 18:00 after a moment */
const eveningAfter = (at: number, zone: string): Slot => {
  // The moment itself counts: out at 18:00 is out that evening
  const slot = nextSlot(at - 1, zone);
  return slot.kind === 'evening' ? slot : nextSlot(slot.at, zone);
};

/** Season by season, the days ahead; from the facts where no season was read */
const seasonsAhead = ({
  facts,
  seasons,
}: NotifyShow): ReadonlyArray<
  readonly [number, ReadonlyArray<SeasonEpisode>]
> => {
  const next = facts.nextEpisodeToAir;
  return seasons.size > 0 || !next?.airDate
    ? [...seasons]
    : [
        [
          next.seasonNumber,
          [
            {
              airDate: next.airDate,
              episodeNumber: next.episodeNumber,
              title: '',
            },
          ],
        ],
      ];
};

type Ahead = Readonly<{ at: number; news: EveningNews }>;

/** What each evening to come would say about a series, by the evening's own rule */
const aheadOf = (show: NotifyShow, now: number, zone: string): Ahead[] =>
  seasonsAhead(show).flatMap(([season, episodes]) => {
    const evenings = new Map(
      episodes
        .filter(({ airDate }) => airDate !== '')
        .map(({ airDate }) => {
          const slot = eveningAfter(outAt(airDate, show.facts.networks), zone);
          return [slot.at, slot] as const;
        }),
    );
    return [...evenings.values()]
      .filter(({ at }) => at > now)
      .flatMap(({ at }) => {
        const news = eveningNewsOf(
          {
            ...show,
            facts: withSeasonDays(show.facts, season, episodes, at),
            seasons: new Map([[season, episodes]]),
          },
          { from: at - DAY_MS, to: at },
        );
        return news ? [{ at, news }] : [];
      });
  });

type EpisodeAhead = Ahead &
  Readonly<{ news: Extract<EveningNews, { what: 'episode' }> }>;

const isEpisode = (ahead: Ahead): ahead is EpisodeAhead =>
  ahead.news.what === 'episode';

/** The first of the evening's episodes: the one they'd watch next */
const episodeAhead = (
  { at, news }: EpisodeAhead,
  shows: ReadonlyArray<NotifyShow>,
): Next['episodes'] => {
  const { season } = news;
  const episode = news.episodes[0] as number;
  const still = shows
    .find(({ facts }) => facts.id === news.facts.id)
    ?.seasons.get(season)
    ?.find(({ episodeNumber }) => episodeNumber === episode)?.stillPath;
  return {
    ...seriesOf(news),
    at,
    episode,
    image: still
      ? buildStillImageUrl(still)
      : backdropOf(news) || posterOf(news),
    season,
  };
};

/**
 * "What you'd get next" on the app's Notifications page: the same rules, run
 * forward from what is watched now
 */
export const upcomingOf = (
  shows: ReadonlyArray<NotifyShow>,
  now: number,
  zone: string,
): Pick<Next, 'episodes' | 'finished' | 'seasons'> => {
  const ahead = shows
    .flatMap((show) => aheadOf(show, now, zone))
    .sort((a, b) => a.at - b.at);
  const episode = ahead.find(isEpisode);
  const season = ahead.find((item) => !isEpisode(item));
  return {
    episodes: episode ? episodeAhead(episode, shows) : null,
    finished: nearestFinish(shows, now),
    seasons: season
      ? {
          ...seriesOf(season.news),
          at: season.at,
          season: season.news.season,
          what: season.news.what === 'complete' ? 'complete' : 'starts',
        }
      : null,
  };
};

/** The series they are on with the fewest to go, all of them out */
const nearestFinish = (
  shows: ReadonlyArray<NotifyShow>,
  now: number,
): Next['finished'] => {
  const nearest = shows
    .flatMap((show) => {
      const state = stateAt(show, now);
      const { lastWatchedAt, nextUp } = state;
      if (
        !nextUp ||
        lastWatchedAt === null ||
        state.snoozed ||
        isStopped(state) ||
        !state.allOut.has(nextUp.season)
      ) {
        return [];
      }
      const { progress } = state;
      const [left, total] = isOver(show.facts)
        ? [progress.open.length, progress.aired.length]
        : (progress.seasons
            .filter(({ seasonNumber }) => seasonNumber === nextUp.season)
            .map(({ aired, open }) => [open, aired] as const)[0] ?? [0, 0]);
      return [{ lastWatchedAt, left, show, total }];
    })
    .sort((a, b) => a.left - b.left || b.lastWatchedAt - a.lastWatchedAt)[0];
  return nearest
    ? {
        ...seriesOf(nearest.show),
        left: nearest.left,
        total: nearest.total,
      }
    : null;
};

/**
 * For the rows with nothing ahead: series they follow that no other row is
 * about, the ones that can still go on before those that are over
 */
export const followedArt = (
  shows: ReadonlyArray<NotifyShow>,
  next: Pick<Next, 'episodes' | 'finished' | 'seasons'>,
  now: number,
): Followed => {
  const told = new Set(
    [next.episodes, next.finished, next.seasons].map((row) => row?.seriesId),
  );
  return shows
    .filter(
      (show) =>
        !told.has(show.facts.id) &&
        show.facts.posterPath &&
        show.facts.backdropPath &&
        !isStopped(stateAt(show, now)),
    )
    .sort((a, b) => Number(isOver(a.facts)) - Number(isOver(b.facts)))
    .slice(0, FOLLOWED)
    .map((show) => ({
      backdropImage: backdropOf(show),
      posterImage: posterOf(show),
    }));
};
