import { DAY_MS } from '../time/utc';

/** How long a snooze lasts: the Paused lane's "back in 3 months" */
export const SNOOZE_MS = 90 * DAY_MS;

/**
 * Snoozed, the one rule for every place that reads it (the Library's
 * Snoozed shelf, the overview's blocks, the Paused lane's asking, Your
 * circle): set aside until `snoozedUntil`, and back on Watching from that
 * moment with nothing written. An end left behind by another answer is
 * never a snooze.
 */
export const isSnoozed = (
  prefs:
    | Readonly<{ paused?: string | null; snoozedUntil?: number | null }>
    | null
    | undefined,
  now: number,
): boolean =>
  prefs?.paused === 'snooze' &&
  typeof prefs.snoozedUntil === 'number' &&
  prefs.snoozedUntil > now;
