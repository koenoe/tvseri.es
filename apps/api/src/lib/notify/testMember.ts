import type { SeriesFacts, SeriesPrefs, WatchSource } from '@tvseri.es/schemas';
import { addDaysUtc, type WatchedEpisode } from '@tvseri.es/utils';
import { EMPTY_PREFS } from '@/lib/db/prefs';
import type { SeasonEpisode } from '@/lib/seasonEpisodes';

import {
  type Member,
  type Message,
  nothingTold,
  planEvening,
  planMorning,
} from './plan';
import type { NotifyShow } from './shows';
import { nextSlot } from './slots';

/**
 * A series as the tests tell it: each season's air days, '' for none yet.
 * `factsOn` gives what TMDB says about it on a day, so a test can live
 * through a season.
 */
export type TestSeries = Readonly<{
  id?: number;
  title: string;
  networks?: SeriesFacts['networks'];
  /** By season, from 1 */
  seasons: ReadonlyArray<ReadonlyArray<string>>;
  /** The day the last season and its dates are first known: unlisted before */
  announcedOn?: string;
  ended?: boolean;
}>;

export const NETFLIX = [
  { id: 213, name: 'Netflix' },
] as SeriesFacts['networks'];
export const HBO = [{ id: 49, name: 'HBO' }] as SeriesFacts['networks'];

export const weekly = (from: string, count: number) =>
  Array.from({ length: count }, (_, index) => addDaysUtc(from, index * 7));

const listedOn = ({ announcedOn, seasons }: TestSeries, day: string) =>
  announcedOn && day < announcedOn ? seasons.slice(0, -1) : seasons;

const factsOn = (series: TestSeries, day: string): SeriesFacts => {
  const listed = listedOn(series, day);
  const all = listed.flatMap((days, index) =>
    days.map((airDate, place) => ({
      airDate,
      episodeNumber: place + 1,
      ...(place === days.length - 1 && { episodeType: 'finale' as const }),
      runtime: 40,
      seasonNumber: index + 1,
    })),
  );
  const aired = all.filter(({ airDate }) => airDate && airDate <= day);
  return {
    backdropPath: null,
    episodeRuntime: 40,
    firstAirDate: listed[0]?.[0] ?? '',
    genreIds: [],
    id: series.id ?? 1,
    imdbId: null,
    lastAirDate: aired.at(-1)?.airDate ?? '',
    lastEpisodeToAir: aired.at(-1) ?? null,
    networks: series.networks ?? NETFLIX,
    nextEpisodeToAir: all.find(({ airDate }) => airDate > day) ?? null,
    numberOfEpisodes: all.length,
    originalLanguage: 'en',
    originCountries: [],
    popularity: 1,
    posterPath: '/p.jpg',
    seasons: listed.map((days, index) => ({
      airDate: days[0] ?? '',
      episodeCount: days.length,
      seasonNumber: index + 1,
    })),
    slug: 'series',
    status:
      series.ended && !all.some(({ airDate }) => airDate > day)
        ? 'Ended'
        : 'Returning Series',
    title: series.title,
    totalRuntime: null,
    type: null,
    voteAverage: 0,
    voteCount: 0,
  };
};

export const watchedOn = (
  season: number,
  episodes: ReadonlyArray<number>,
  at: number | string,
  source: WatchSource = 'here',
): WatchedEpisode[] =>
  episodes.map((episodeNumber) => ({
    episodeNumber,
    seasonNumber: season,
    source,
    watchedAt: typeof at === 'string' ? Date.parse(at) : at,
  }));

export const upTo = (count: number) =>
  Array.from({ length: count }, (_, index) => index + 1);

export type Following = Readonly<{
  prefs?: Partial<SeriesPrefs>;
  series: TestSeries;
  watched?: ReadonlyArray<WatchedEpisode>;
}>;

const showOn = (
  { prefs, series, watched = [] }: Following,
  now: number,
): NotifyShow => {
  const day = new Date(now).toISOString().slice(0, 10);
  return {
    facts: factsOn(series, day),
    prefs: { ...EMPTY_PREFS, ...prefs },
    seasons: new Map(
      listedOn(series, day).map((days, index) => [
        index + 1,
        days.map(
          (airDate, place): SeasonEpisode => ({
            airDate,
            episodeNumber: place + 1,
            episodeType: place === days.length - 1 ? 'finale' : undefined,
            title: `Episode ${place + 1}`,
          }),
        ),
      ]),
    ),
    watched: watched.filter((item) => item.watchedAt <= now),
  };
};

export type Sent = Readonly<{
  body: string;
  day: string;
  hour: number;
  thread: Message['thread'];
  title: string;
}>;

/** Everything a member is told between two moments, slot by slot */
export const live = (
  following: ReadonlyArray<Following>,
  {
    linkedAt = new Map(),
    from,
    off = [],
    syncs = () => [],
    to,
    zone = 'Europe/London',
  }: Readonly<{
    linkedAt?: Parameters<typeof planMorning>[0]['linkedAt'];
    from: string;
    off?: ReadonlyArray<
      'episodes' | 'finished' | 'followers' | 'seasons' | 'syncs'
    >;
    syncs?: (now: number) => Parameters<typeof planMorning>[0]['syncs'];
    to: string;
    zone?: string;
  }>,
): Sent[] => {
  const since = Date.parse(from);
  const sent: Sent[] = [];
  let told = nothingTold(since);
  for (
    let slot = nextSlot(since, zone);
    slot.at <= Date.parse(to);
    slot = nextSlot(slot.at, zone)
  ) {
    const member: Member = {
      off: new Set(off),
      shows: following.map((item) => showOn(item, slot.at)),
      since,
      told,
      zone,
    };
    const plan =
      slot.kind === 'morning'
        ? planMorning(
            {
              ...member,
              favourites: new Set(),
              linkedAt,
              syncs: syncs(slot.at),
            },
            slot,
          )
        : planEvening(member, slot, null);
    told = plan.told;
    sent.push(
      ...plan.messages.map(({ thread, words }) => ({
        ...words,
        day: slot.day,
        hour: slot.kind === 'morning' ? 9 : 18,
        thread,
      })),
    );
  }
  return sent;
};
