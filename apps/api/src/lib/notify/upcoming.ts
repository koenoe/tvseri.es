import type { NotificationSettings } from '@tvseri.es/schemas';
import {
  buildPosterImageUrl,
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

const seriesOf = ({ facts }: Pick<NotifyShow, 'facts'>) => ({
  posterImage: facts.posterPath ? buildPosterImageUrl(facts.posterPath) : '',
  seriesId: facts.id,
  title: facts.title,
});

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

const isEpisode = ({ news }: Ahead) => news.what === 'episode';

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
    episodes: episode ? { ...seriesOf(episode.news), at: episode.at } : null,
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
      const left = isOver(show.facts)
        ? state.unwatched.length
        : state.unwatched.filter(({ season }) => season === nextUp.season)
            .length;
      return [{ lastWatchedAt, left, show }];
    })
    .sort((a, b) => a.left - b.left || b.lastWatchedAt - a.lastWatchedAt)[0];
  return nearest ? { ...seriesOf(nearest.show), left: nearest.left } : null;
};
