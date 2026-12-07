import { formatDuration, plural } from '@tvseri.es/utils';

import {
  type BingePlan,
  NIGHTS_OPTIONS,
  type NightsMode,
  type PerNight,
} from './bingePlan';

/**
 * The Binge calculator's words: its controls, the hero's line and the
 * season ladder's head. The web's card and placeholder and the app's
 * answer draw the same ones.
 */

/** The switches' first choice */
export const DEFAULT_PER_NIGHT: PerNight = 2;
export const DEFAULT_MODE: NightsMode = 'every';

/** Steps to the next of the day's shows */
export const ANOTHER_LABEL = 'Another series';
/** Over the finish day */
export const DONE_LABEL = 'All done';
/** The axis' start */
export const TONIGHT_LABEL = 'Tonight';
export const EACH_NIGHT_LABEL = 'Each night';
export const EACH_NIGHT_NOTE = '· where it lands';
export const NIGHTS_LABEL = 'Nights';

/** The ladder's note: per season, or past ten seasons in fives */
export const ladderNote = (grouped: boolean) =>
  grouped ? 'seasons in fives' : 'When each one is done';

/** The ladder's title: "5 seasons, 62 episodes" */
export const ladderTitle = (seasons: ReadonlyArray<number>) =>
  `${plural(seasons.length, 'season')}, ${plural(
    seasons.reduce((sum, count) => sum + count, 0),
    'episode',
  )}`;

/** The hero's line under the date: "1h 39m a night", "weekends", "47 nights" */
export function bingeLine({
  mode,
  perNight,
  plan,
  runtime,
}: Readonly<{
  mode: NightsMode;
  perNight: number;
  plan: Pick<BingePlan, 'nights'>;
  runtime: number;
}>): ReadonlyArray<string> {
  const words = NIGHTS_OPTIONS.find((option) => option.mode === mode)?.words;
  return [
    `${formatDuration(perNight * runtime)} a night`,
    words ?? '',
    plural(plan.nights, 'night'),
  ];
}
