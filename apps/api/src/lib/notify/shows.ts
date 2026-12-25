import { STREAMING_NETWORK_IDS } from '@tvseri.es/constants';
import type { SeriesFacts, SeriesPrefs } from '@tvseri.es/schemas';
import {
  addDaysUtc,
  analyzeShow,
  type ShowState,
  type WatchedEpisode,
} from '@tvseri.es/utils';

import type { SeasonEpisode } from '@/lib/seasonEpisodes';

/** A series a member follows, as the rules read it */
export type NotifyShow = Readonly<{
  facts: SeriesFacts;
  prefs: SeriesPrefs;
  /** The episodes of the seasons that are on now or next, by season */
  seasons: ReadonlyMap<number, ReadonlyArray<SeasonEpisode>>;
  watched: ReadonlyArray<WatchedEpisode>;
}>;

export const stateAt = (show: NotifyShow, now: number): ShowState =>
  analyzeShow(show, now);

/** Midnight Pacific, whichever way its clocks stand */
const STREAMS_FROM = 'T08:00:00Z';
/** By then the evening it was shown is over on America's west coast too */
const SHOWN_BY = 'T06:00:00Z';

/**
 * When an episode is certain to be out, wherever the member is (TMDB has its
 * day, no time): a streaming service has it from midnight Pacific, a TV
 * channel has shown it once its evening is over. Told at the first 18:00
 * after this, a message never comes before the episode.
 */
export const outAt = (
  airDate: string,
  networks: SeriesFacts['networks'],
): number =>
  networks.length > 0 &&
  networks.every((network) => STREAMING_NETWORK_IDS.has(network.id))
    ? Date.parse(`${airDate}${STREAMS_FROM}`)
    : Date.parse(`${addDaysUtc(airDate, 1)}${SHOWN_BY}`);
