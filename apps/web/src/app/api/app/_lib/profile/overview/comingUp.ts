import 'server-only';

import type { Overview } from '@tvseri.es/schemas';
import { todayUtc } from '@tvseri.es/utils';
import { laterRows } from '@/lib/profile/later';
import { nothingAhead } from '@/lib/profile/tickets';
import { thisWeekItemOf } from '../../home/itemMappers';
import type { OwnerLane } from './lane';

/** The tickets, and what is further off */
export function comingUpLane(
  overview: Overview,
  now: number,
): OwnerLane<'comingUp'> {
  const today = todayUtc(now);
  const waitingFor = overview.waitingFor ?? { items: [] };
  const heldLater = overview.heldLater ?? [];
  const later = laterRows(waitingFor.items, heldLater, now).map((row) => ({
    backdropColor: '',
    date: row.date,
    daysToGo: Math.max(
      0,
      Math.round((Date.parse(row.date) - Date.parse(today)) / 86400000),
    ),
    kind: (row.tone === 'cyan' ? 'binge' : 'returning') as
      | 'binge'
      | 'returning',
    label: row.lead.text,
    poster: row.posterImage,
    progressFraction: row.at / 100,
    seriesId: row.seriesId,
    slug: row.slug,
    title: row.title,
  }));
  return {
    later,
    nothingAhead: nothingAhead(overview, waitingFor, heldLater),
    tickets: overview.comingUp.map(thisWeekItemOf),
  };
}
