import { formatMonthDay } from './calendarDay';
import { formatMonthYear } from './date';

/** "Finished Nov 3" this year (UTC day), "Finished Mar 2025" before */
export function finishedLabel(finishedAt: number, now: number): string {
  const year = new Date(finishedAt).getUTCFullYear();
  const when =
    year === new Date(now).getUTCFullYear()
      ? formatMonthDay(finishedAt)
      : formatMonthYear(finishedAt);
  return `Finished ${when}`;
}
