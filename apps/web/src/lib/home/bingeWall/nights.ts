import type { BingeWallKey } from '@tvseri.es/schemas';
import { formatDuration, plural } from '@tvseri.es/utils';
import { addDays, getYear, parseISO } from 'date-fns';

import { WEEKDAY_PATTERN, yearSuffix } from '@/lib/format/date';
import { formatLocalDate } from '@/lib/format/datePattern';

/**
 * The opened picture's plan: this many episodes a night from tonight, and
 * the day it is done. Pure ("today" is the viewer's, passed in), so the app
 * ports it (`contract/rules/binge-wall/`).
 */

/** The steps go up to this many a night, further only when a wall's first pace is */
const MOST_A_NIGHT = 6;

/**
 * The nights a wall has, and the least it starts at: "What to binge this
 * weekend" opens on a pace that is done by Sunday
 */
const PACE: Readonly<
  Record<BingeWallKey, Readonly<{ least: number; nights: number }>>
> = {
  month: { least: 2, nights: 30 },
  season: { least: 3, nights: 90 },
  tonight: { least: 1, nights: 1 },
  weekend: { least: 2, nights: 3 },
};

/** The episodes a night a picture opens on, and the most its steps reach */
export function paceOf(
  key: BingeWallKey,
  episodes: number,
): Readonly<{ max: number; start: number }> {
  const { least, nights } = PACE[key];
  const start = Math.min(
    episodes,
    Math.max(least, Math.ceil(episodes / nights)),
  );
  return { max: Math.max(start, Math.min(MOST_A_NIGHT, episodes)), start };
}

/** "Mon Nov 23", with its year when that isn't `today`'s */
export const nightLabel = (day: Date, today: Date): string => {
  const year = getYear(day);
  const suffix = year === getYear(today) ? '' : yearSuffix(year);
  return `${formatLocalDate(day, WEEKDAY_PATTERN)}${suffix}`;
};

export type NightsPlan = Readonly<{
  /** "Done in one night", "Done in 3 nights" */
  done: string;
  /** "Tonight", "Fri Dec 25", "Thu Jan 21, 2027" */
  finish: string;
  /** The last night as `YYYY-MM-DD`: which way the date rolls */
  finishDay: string;
  /** "2h 58m a night" */
  nightly: string;
  nights: number;
}>;

export function nightsPlan({
  episodes,
  minutes,
  perNight,
  today,
}: Readonly<{
  episodes: number;
  /** All of them together */
  minutes: number;
  perNight: number;
  /** `YYYY-MM-DD`, the viewer's */
  today: string;
}>): NightsPlan {
  const nights = Math.ceil(episodes / perNight);
  const start = parseISO(today);
  const last = addDays(start, nights - 1);
  const nightly = (minutes / episodes) * Math.min(perNight, episodes);
  return {
    done:
      nights === 1 ? 'Done in one night' : `Done in ${plural(nights, 'night')}`,
    finish: nights === 1 ? 'Tonight' : nightLabel(last, start),
    finishDay: formatLocalDate(last, 'yyyy-MM-dd'),
    nightly: `${formatDuration(nightly)} a night`,
    nights,
  };
}
