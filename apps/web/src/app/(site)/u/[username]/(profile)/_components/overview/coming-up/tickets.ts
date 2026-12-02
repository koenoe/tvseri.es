import type {
  ComingUpItem,
  Overview,
  WaitingFor,
  WaitSeason,
} from '@tvseri.es/schemas';
import { daysBetweenUtc } from '@tvseri.es/utils';

import type { AiringBinge } from '@/lib/series/binge';

/**
 * Nothing ahead at all: no ticket in the 30 days, no date after them and
 * no show waiting for one, so the calendar would be empty too
 */
export const nothingAhead = (
  { comingUp, datedLater }: Pick<Overview, 'comingUp' | 'datedLater'>,
  waiting: WaitingFor,
) => comingUp.length === 0 && !datedLater && waiting.items.length === 0;

/** Coming up's window: a binge day past it has no ticket */
const WINDOW_DAYS = 30;

/** A show's wait as this tab has it: the binge day its Remote read, and the wait if it holds */
export type TabWait = Readonly<{
  binge: AiringBinge | null;
  held: WaitSeason | null;
}>;

/** The held season's one ticket: the day all of it is out, in the window */
const bingeTicket = (
  ticket: ComingUpItem,
  binge: AiringBinge,
  held: WaitSeason,
  today: string,
): ComingUpItem | null => {
  if (!binge.date) return null;
  const daysToGo = daysBetweenUtc(today, binge.date);
  if (daysToGo < 0 || daysToGo > WINDOW_DAYS) return null;
  return {
    ...ticket,
    date: binge.date,
    daysToGo,
    episode: binge.count,
    kind: 'season-finale',
    release: 'weekly',
    season: held.season,
    waiting: {
      count: binge.count,
      ...(binge.parts && { parts: binge.parts }),
    },
  };
};

/**
 * Coming up as this tab has it (the server's tickets until a wait changes
 * here): B on a tile swaps a show's weekly ticket for its binge day's (or
 * none past the window), as the next load would; B again takes a waiting
 * ticket away. `waitOf` answers for the shows the tab knows a binge day
 * for, null for the rest.
 */
export function liveComingUp(
  items: ReadonlyArray<ComingUpItem>,
  today: string,
  waitOf: (seriesId: number) => TabWait | null,
): ReadonlyArray<ComingUpItem> {
  let changed = false;
  const live = items.flatMap((ticket) => {
    const wait = waitOf(ticket.seriesId);
    if (!wait) return [ticket];
    if (wait.held && !ticket.waiting) {
      changed = true;
      const binge =
        wait.binge && bingeTicket(ticket, wait.binge, wait.held, today);
      return binge ? [binge] : [];
    }
    if (!wait.held && ticket.waiting) {
      changed = true;
      return [];
    }
    return [ticket];
  });
  return changed ? live.sort((a, b) => a.date.localeCompare(b.date)) : items;
}
