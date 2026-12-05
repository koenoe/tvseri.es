import { plural } from '../text/count';

/**
 * The one way every page writes a time span (time left, runtimes, totals): 58 →
 * "58m", 120 → "2h", 190 → "3h 10m"; no "15h 0m", no days. Rounded to the
 * minute, never negative.
 */
export function formatDuration(minutes: number): string {
  const total = Math.max(0, Math.round(minutes));
  const hours = Math.floor(total / 60);
  const rest = total % 60;
  if (hours === 0) {
    return `${rest}m`;
  }
  return rest === 0 ? `${hours}h` : `${hours}h ${rest}m`;
}

/**
 * The same span spelled out for a screen reader's label: 46h → "46
 * hours", 125 → "2 hours 5 minutes".
 */
export function formatDurationWords(minutes: number): string {
  const total = Math.max(0, Math.round(minutes));
  const hours = Math.floor(total / 60);
  const rest = total % 60;
  const words = [
    hours > 0 ? plural(hours, 'hour') : '',
    rest > 0 || hours === 0 ? plural(rest, 'minute') : '',
  ];
  return words.filter(Boolean).join(' ');
}

export function formatRuntime(minutes: number | null | undefined) {
  return minutes && minutes > 0 ? formatDuration(minutes) : null;
}
