/**
 * Time watched in whole hours, the half hour rounding up: the one rule
 * behind every day-and-hour figure on the profile and its Stats, so the
 * same year reads the same hours on Overview ("13d 23h") and on Stats
 * ("1w 6d 23h"), each in its own words.
 */
export const wholeHours = (minutes: number): number =>
  Math.max(0, Math.round(minutes / 60));
