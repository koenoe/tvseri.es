import { formatMonthDay } from './calendarDay';
import { formatMonthYear } from './date';

/** "Nov 3" this year (UTC day), "Mar 2025" before */
const whenOf = (at: number, now: number) =>
  new Date(at).getUTCFullYear() === new Date(now).getUTCFullYear()
    ? formatMonthDay(at)
    : formatMonthYear(at);

/** "Finished Nov 3" this year (UTC day), "Finished Mar 2025" before */
export function finishedLabel(finishedAt: number, now: number): string {
  return `Finished ${whenOf(finishedAt, now)}`;
}

/** A caught-up series' word (`caughtUpState`): "Finished" or "Up to date" */
export const caughtUpWord = (state: 'finished' | 'up-to-date') =>
  state === 'finished' ? 'Finished' : 'Up to date';

/**
 * A caught-up series and since when (`caughtUpState`): "Finished Nov 3",
 * or "Up to date since Mar 2025" on a series still running
 */
export function caughtUpLabel(
  state: 'finished' | 'up-to-date',
  at: number,
  now: number,
): string {
  return state === 'finished'
    ? finishedLabel(at, now)
    : `Up to date since ${whenOf(at, now)}`;
}
