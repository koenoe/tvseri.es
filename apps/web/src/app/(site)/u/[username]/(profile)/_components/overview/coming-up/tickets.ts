import type {
  ComingUpItem,
  HeldLaterItem,
  Overview,
  WaitingFor,
  WaitSeason,
} from '@tvseri.es/schemas';
import { daysBetweenUtc } from '@tvseri.es/utils';

import type { AiringBinge } from '@/lib/series/binge';

/**
 * Nothing ahead at all: no ticket in the 30 days, no date after them, no
 * show waiting for one and no season waited for, so the calendar would be
 * empty too
 */
export const nothingAhead = (
  { comingUp, datedLater }: Pick<Overview, 'comingUp' | 'datedLater'>,
  waiting: WaitingFor,
  held: ReadonlyArray<HeldLaterItem>,
) =>
  comingUp.length === 0 &&
  !datedLater &&
  waiting.items.length === 0 &&
  held.length === 0;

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
    allOut: {
      count: binge.count,
      date: binge.date,
      ...(binge.parts && { parts: binge.parts }),
    },
    date: binge.date,
    daysToGo,
    episode: binge.count,
    kind: 'season-finale',
    release: 'weekly',
    season: held.season,
    waiting: {},
  };
};

/**
 * The held season's Later row, from the ticket it replaces: its binge day
 * past the window (a premiere still to come starts that day). Not dated
 * yet, no row, as on the server
 */
const heldRow = (
  ticket: ComingUpItem,
  binge: AiringBinge,
  held: WaitSeason,
  today: string,
): HeldLaterItem | null => {
  if (!binge.date || daysBetweenUtc(today, binge.date) < 0) return null;
  const starts =
    ticket.kind === 'season-premiere' && daysBetweenUtc(today, ticket.date) > 0
      ? ticket.date
      : null;
  return {
    count: binge.count,
    date: binge.date,
    posterImage: ticket.posterImage,
    season: held.season,
    seriesId: ticket.seriesId,
    since: held.at,
    slug: ticket.slug,
    title: ticket.title,
    ...(starts && { starts }),
  };
};

/** Coming up's tickets and held Later rows as this tab has them */
export type LiveComingUp = Readonly<{
  tickets: ReadonlyArray<ComingUpItem>;
  held: ReadonlyArray<HeldLaterItem>;
}>;

/**
 * Coming up as this tab has it (the server's rows until a wait changes
 * here): B on a tile swaps a show's weekly ticket for its binge day's, or
 * for a Later row past the window, as the next load would; B again or Undo
 * takes a waiting ticket or held row away. `waitOf` answers for the shows
 * the tab knows a binge day for, null for the rest.
 */
export function liveComingUp(
  items: ReadonlyArray<ComingUpItem>,
  heldItems: ReadonlyArray<HeldLaterItem>,
  today: string,
  waitOf: (seriesId: number) => TabWait | null,
): LiveComingUp {
  let changed = false;
  const moved: HeldLaterItem[] = [];
  const live = items.flatMap((ticket) => {
    const wait = waitOf(ticket.seriesId);
    if (!wait) return [ticket];
    if (wait.held && !ticket.waiting) {
      changed = true;
      const binge =
        wait.binge && bingeTicket(ticket, wait.binge, wait.held, today);
      if (binge) return [binge];
      const row = wait.binge && heldRow(ticket, wait.binge, wait.held, today);
      if (row) moved.push(row);
      return [];
    }
    if (!wait.held && ticket.waiting) {
      changed = true;
      return [];
    }
    return [ticket];
  });
  const kept = heldItems.filter((item) => waitOf(item.seriesId)?.held !== null);
  return {
    held:
      moved.length === 0 && kept.length === heldItems.length
        ? heldItems
        : [...kept, ...moved],
    tickets: changed
      ? live.sort((a, b) => a.date.localeCompare(b.date))
      : items,
  };
}
