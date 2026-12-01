/**
 * "21:05": a moment's time on the 24-hour clock (`h23`, so midnight is 00),
 * in `timeZone` or the viewer's own. The one clock every time label uses.
 */
export const formatClock = (at: number, timeZone?: string): string =>
  new Intl.DateTimeFormat('en-GB', {
    hour: '2-digit',
    hourCycle: 'h23',
    minute: '2-digit',
    timeZone,
  }).format(new Date(at));
