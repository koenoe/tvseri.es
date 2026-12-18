import { viewerTimeZone } from './viewerZone';

/** A row draws one each, and making one costs more than all it formats */
const clocks = new Map<string, Intl.DateTimeFormat>();

/**
 * "21:05": a moment's time on the 24-hour clock (`h23`, so midnight is 00),
 * in `timeZone` or the viewer's own. The one clock every time label uses.
 */
export function formatClock(
  at: number,
  timeZone: string = viewerTimeZone(),
): string {
  let clock = clocks.get(timeZone);
  if (!clock) {
    clock = new Intl.DateTimeFormat('en-GB', {
      hour: '2-digit',
      hourCycle: 'h23',
      minute: '2-digit',
      timeZone,
    });
    clocks.set(timeZone, clock);
  }
  return clock.format(at);
}
