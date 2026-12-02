import { daysBetweenUtc } from '../time/utc';
import { endsSeason } from './aired';

/** A season's episode as its season read has it */
type SeasonEpisode = Readonly<{
  /** `YYYY-MM-DD`, '' when TMDB has none */
  airDate: string;
  episodeNumber: number;
  episodeType?: 'finale' | 'mid-season';
}>;

/** A binge day: the season's size, and the day all of it is out (null: not dated yet) */
export type BingeDay = Readonly<{ count: number; date: string | null }>;

/** Longer seasons (soaps, long anime): "all out" means nothing there */
const MAX_EPISODES = 26;
/** Closer than this on average is more than two a week: a daily show */
const MIN_DAYS_APART = 3.5;

const isDaily = (days: ReadonlyArray<string>) =>
  days.length >= 3 &&
  daysBetweenUtc(days[0] as string, days.at(-1) as string) / (days.length - 1) <
    MIN_DAYS_APART;

/**
 * When a weekly season is all out, from its episodes (the season read): the
 * last episode's day when that day carries a sign the season ends there
 * (`endsSeason`, the one rule's signs, read ahead), else no date yet. Null
 * for a season with nothing to wait out: one episode, all on one day, over
 * 26 episodes, or more than two a week.
 */
export const bingeDayOf = (
  episodes: ReadonlyArray<SeasonEpisode>,
  show: Readonly<{ status: string }>,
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
  const dated = Boolean(last.airDate) && endsSeason(last, show);
  return { count, date: dated ? last.airDate : null };
};
