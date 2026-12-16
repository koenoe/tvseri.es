import type { WatchSource } from '@tvseri.es/schemas';
import { formatAirWeekdayDate } from '@/lib/format/airDate';

import { UNDATED_LINE, WATCHED_UNDATED } from '@/lib/marking/copy';
import type { WatchRecord } from '@/lib/marking/types';
import { formatWatchedAt } from '@/lib/series/episodes/format';
import { isElsewhere, sourceLabel } from '@/lib/watchSource/look';
import { type ChipState, isWatchedChip } from './chips';

/**
 * What one episode's chip says about it:
 * "Today, 21:40", "Nov 9, 21:40", "Don’t remember when", "Skipped",
 * "Airs Fri Nov 13" or "Not watched".
 */
export function chipStatus(
  state: ChipState,
  record: WatchRecord | undefined,
  airDate: string | undefined,
  now: number,
  /** The viewer's IANA zone, for the watched day and time */
  timeZone: string,
): string {
  if (state === 'nd') {
    return UNDATED_LINE;
  }
  if (state === 'w' && record) {
    return formatWatchedAt(record.watchedAt, now, timeZone);
  }
  if (state === 'sk') {
    return 'Skipped';
  }
  if (state === 'na') {
    const day = airDate ? formatAirWeekdayDate(airDate, now) : '';
    return day ? `Airs ${day}` : 'Not aired yet';
  }
  return 'Not watched';
}

/**
 * A chip's tooltip and accessible name: "S02E05 Pop · Not watched", and
 * where a watch came from elsewhere ("… · Nov 28, 22:41 · Netflix sync")
 */
export function chipTitle(
  name: string,
  state: ChipState,
  status: string,
  upTo: boolean,
  source?: WatchSource,
): string {
  const said = state === 'nd' ? WATCHED_UNDATED : status;
  const from =
    isWatchedChip(state) && isElsewhere(source)
      ? ` · ${sourceLabel(source)}`
      : '';
  return `${name} · ${said}${from}${upTo ? ' · I’m up to here' : ''}`;
}
