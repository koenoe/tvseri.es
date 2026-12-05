import type { AllOutDay, BingeDay, Episode } from '@tvseri.es/schemas';

import { daysBetweenUtc } from '../time/utc';
import { endsSeason } from './aired';

/** A season's episode as its season read has it */
type SeasonEpisode = Readonly<{
  /** `YYYY-MM-DD`, '' when TMDB has none */
  airDate: string;
  episodeNumber: number;
  episodeType?: Episode['episodeType'];
}>;

/** Longer seasons (soaps, long anime): "all out" means nothing there */
const MAX_EPISODES = 26;
/**
 * Air days closer than this (the median gap) are more than two a week: a
 * daily show. Mon + Thu (3 and 4 days apart) is still a weekly drip.
 */
const MIN_DAYS_APART = 3;

const medianGap = (days: ReadonlyArray<string>) => {
  const gaps = days
    .slice(1)
    .map((day, index) => daysBetweenUtc(days[index] as string, day))
    .sort((a, b) => a - b);
  const middle = Math.floor(gaps.length / 2);
  return gaps.length % 2 === 1
    ? (gaps[middle] as number)
    : ((gaps[middle - 1] as number) + (gaps[middle] as number)) / 2;
};

const isDaily = (days: ReadonlyArray<string>) =>
  days.length >= 3 && medianGap(days) < MIN_DAYS_APART;

/** A few drops of several episodes each: every air day carries two or more */
const partsOf = (
  episodes: ReadonlyArray<SeasonEpisode>,
  days: ReadonlyArray<string>,
) =>
  days.length >= 2 &&
  days.every(
    (day) => episodes.filter((episode) => episode.airDate === day).length >= 2,
  )
    ? days.length
    : undefined;

/**
 * When a weekly season is all out, from its episodes (the season read): the
 * last episode's day when that day carries a sign the season ends there
 * (`endsSeason`, the one rule's signs, read ahead), else no date yet. Null
 * for a season with nothing to wait out: one episode, all on one day, over
 * 26 episodes, or more than two a week.
 */
export const bingeDayOf = (
  episodes: ReadonlyArray<SeasonEpisode>,
  show: Readonly<{
    status: string;
    /** The previous regular season's episode count (`previousSeasonCount`) */
    previousCount?: number;
  }>,
): BingeDay | null => {
  const count = episodes.length;
  const days = [
    ...new Set(episodes.map((episode) => episode.airDate).filter(Boolean)),
  ].sort();
  const undated = episodes.some((episode) => !episode.airDate);
  const oneDay = days.length <= 1 && !undated;
  if (count < 2 || count > MAX_EPISODES || oneDay || isDaily(days)) {
    return null;
  }
  const last = episodes.reduce((latest, episode) =>
    episode.episodeNumber > latest.episodeNumber ? episode : latest,
  );
  const dated =
    Boolean(last.airDate) &&
    endsSeason(last, {
      allDated: !undated,
      episodeCount: count,
      previousCount: show.previousCount,
      status: show.status,
    });
  const parts = undated ? undefined : partsOf(episodes, days);
  return {
    count,
    date: dated ? last.airDate : null,
    ...(parts !== undefined && { parts }),
  };
};

/**
 * A binge day as a ticket carries it: only once dated ("Weekly until Dec
 * 29", "All 10 out"); undefined otherwise, so the ticket says "Weekly"
 */
export const allOutDayOf = (
  binge: BingeDay | null | undefined,
): AllOutDay | undefined =>
  binge?.date
    ? {
        count: binge.count,
        date: binge.date,
        ...(binge.parts && { parts: binge.parts }),
      }
    : undefined;
