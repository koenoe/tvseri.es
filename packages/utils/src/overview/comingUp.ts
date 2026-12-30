import type {
  ComingUpItem,
  HeldLaterItem,
  WaitingFor,
  WaitingForItem,
} from '@tvseri.es/schemas';
import { allOutDayOf } from '../series/bingeDay';
import { episodeKindOf, seasonBounds } from '../series/episodeKind';
import { episodeNumberAt } from '../series/episodeNumbers';
import { isStopped } from '../series/stopped';
import { movedFrom } from '../series/wait';
import { daysBetweenUtc, todayUtc } from '../time/utc';
import { identity, inWindow, WINDOW_DAYS } from './shared';
import type { ShowState } from './showState';

/** A finished show back within Coming up's window: a ticket, not a Later row */
export const returnsSoon = (
  item: WaitingForItem,
): item is WaitingForItem & { nextDate: string; daysToGo: number } =>
  item.state === 'dated' &&
  Boolean(item.nextDate) &&
  item.daysToGo !== undefined &&
  item.daysToGo <= WINDOW_DAYS;

/**
 * Whether a followed show's next date (`YYYY-MM-DD`) is past the window:
 * Coming up has no ticket for it, the calendar has the day. Not capped at
 * the calendar's twelve months: a date that far out is rare, and the
 * calendar then says nothing is dated yet.
 */
export const datedLater = (
  dates: ReadonlyArray<string | undefined>,
  now: number,
) =>
  dates.some(
    (date) =>
      date !== undefined &&
      date !== '' &&
      daysBetweenUtc(todayUtc(now), date) > WINDOW_DAYS,
  );

/**
 * The waiting shows without the returns that became tickets and the shows
 * with a season waited for (`held`, by series id): such a show is its binge
 * ticket or held row, or, with no binge day yet, not in Coming up at all,
 * as a tracked show's wait is
 */
export const waitingForLater = (
  waiting: WaitingFor,
  held: ReadonlyMap<number, unknown>,
): WaitingFor => ({
  ...waiting,
  items: waiting.items.filter(
    (item) => !returnsSoon(item) && !held.has(item.seriesId),
  ),
});

type TicketSource = Readonly<{ state: ShowState; onWatchlist: boolean }>;

/**
 * An episode ticket's release from the facts, no TMDB call: an episode of
 * the season aired on another day, so the season comes out one by one
 */
const episodeRelease = (
  facts: ShowState['facts'],
  next: NonNullable<ShowState['facts']['nextEpisodeToAir']>,
): ComingUpItem['release'] => {
  const last = facts.lastEpisodeToAir;
  return last?.seasonNumber === next.seasonNumber &&
    last.airDate &&
    last.airDate !== next.airDate
    ? 'weekly'
    : null;
};

/**
 * A held season's binge day: the season's read, else the day it was chosen
 * with (the read failed); null while not dated
 */
const heldDateOf = (
  state: ShowState,
  waiting: NonNullable<ShowState['waiting']>,
) => (state.binge ? state.binge.date : waiting.until);

/**
 * A held season's one ticket: its binge day within the 30 days ("All 10
 * out", Waiting), with where TMDB moved it from since the wait was chosen.
 * Without its season's episodes (the read failed) the day it was chosen
 * with stands in, its size unknown (no `allOut`: "Season finale").
 */
const bingeTicket = (
  state: ShowState,
  waiting: NonNullable<ShowState['waiting']>,
  onWatchlist: boolean,
  now: number,
): ComingUpItem | null => {
  const { binge } = state;
  const date = heldDateOf(state, waiting);
  if (!date) return null;
  const daysToGo = daysBetweenUtc(todayUtc(now), date);
  if (!inWindow(daysToGo)) return null;
  const { first, last, episodeNumbers } = seasonBounds(
    state.facts.seasons,
    waiting.season,
  );
  const moved = movedFrom(waiting, date);
  const allOut = allOutDayOf(binge);
  return {
    ...identity(state),
    ...(allOut && { allOut }),
    date,
    daysToGo,
    episode: binge
      ? episodeNumberAt(
          { episodeNumbers, firstEpisodeNumber: first },
          binge.count,
        )
      : last || first,
    kind: 'season-finale',
    onWatchlist,
    provider: null,
    release: 'weekly',
    season: waiting.season,
    waiting: moved ? { movedFrom: moved } : {},
  };
};

/**
 * Tickets for the next 30 days from the shows' next episode to air; an
 * episode's release from the facts, a premiere's and the provider later
 */
export const buildComingUp = (
  sources: ReadonlyArray<TicketSource>,
  now: number,
): ComingUpItem[] => {
  const seen = new Set<number>();
  const tickets: ComingUpItem[] = [];

  for (const { onWatchlist, state } of sources) {
    const next = state.facts.nextEpisodeToAir;
    if (isStopped(state) || seen.has(state.facts.id)) continue;
    if (state.waiting) {
      // A held season keeps one ticket: the day all of it is out
      const ticket = bingeTicket(state, state.waiting, onWatchlist, now);
      if (ticket) {
        seen.add(state.facts.id);
        tickets.push(ticket);
      }
      continue;
    }
    if (!next?.airDate) continue;
    const daysToGo = daysBetweenUtc(todayUtc(now), next.airDate);
    if (!inWindow(daysToGo)) continue;
    seen.add(state.facts.id);

    const kind = episodeKindOf(next, state.facts.seasons);
    tickets.push({
      ...identity(state),
      date: next.airDate,
      daysToGo,
      episode: next.episodeNumber,
      kind,
      onWatchlist,
      provider: null,
      release: kind === 'episode' ? episodeRelease(state.facts, next) : null,
      season: next.seasonNumber,
    });
  }

  return tickets.sort((a, b) => a.date.localeCompare(b.date));
};

/**
 * The seasons waited for whose binge day is past the 30 days (Later rows).
 * A wait with no binge day yet has no row, as a finished show has none
 * without its return date; a day already gone has none either: the season
 * is all out by then, or its date is stale.
 */
export const buildHeldLater = (
  sources: ReadonlyArray<TicketSource>,
  now: number,
): HeldLaterItem[] => {
  const seen = new Set<number>();
  const today = todayUtc(now);
  return sources.flatMap(({ state }) => {
    const { waiting } = state;
    if (!waiting || isStopped(state) || seen.has(state.facts.id)) return [];
    const date = heldDateOf(state, waiting);
    if (!date || daysBetweenUtc(today, date) <= WINDOW_DAYS) return [];
    seen.add(state.facts.id);
    const premiere = state.facts.seasons.find(
      (season) => season.seasonNumber === waiting.season,
    )?.airDate;
    const starts =
      premiere && daysBetweenUtc(today, premiere) > 0 ? premiere : null;
    return [
      {
        ...identity(state),
        count: state.binge ? state.binge.count : null,
        date,
        season: waiting.season,
        since: waiting.at,
        ...(starts && { starts }),
      },
    ];
  });
};
