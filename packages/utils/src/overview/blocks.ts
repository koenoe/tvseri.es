import { CATCHING_UP_MIN } from '@tvseri.es/constants';
import type {
  AlmostDoneItem,
  CatchingUpItem,
  ComingUpItem,
  HeldLaterItem,
  OutNowItem,
  Overview,
  PausedItem,
  PremiereRunway,
  UpNextItem,
  WaitingFor,
  WaitingForItem,
} from '@tvseri.es/schemas';
import { buildPosterImageUrl } from '../buildImageUrl';
import {
  episodeMinutes,
  minutesFor,
  resolveSeasonMinutes,
} from '../runtime/minutesFor';
import { allOutDayOf } from '../series/bingeDay';
import { episodeKindOf, seasonBounds } from '../series/episodeKind';
import { isSeasonPremiere } from '../series/episodeNumbers';
import { isOver } from '../series/status';
import { isStopped } from '../series/stopped';
import { isSetAside as isSetAsideByWait, movedFrom } from '../series/wait';
import { DAY_MS, daysBetweenUtc, todayUtc } from '../time/utc';
import { codeOf, type EpisodeRef, type ShowState } from './showState';

const PAUSED_AFTER = 90 * DAY_MS;
const ALMOST_DONE_MAX = 2;
/** How long an aired episode or season is Out now */
const OUT_NOW_DAYS = 14;
const WINDOW_DAYS = 30;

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

const poster = (state: ShowState) =>
  state.facts.posterPath ? buildPosterImageUrl(state.facts.posterPath) : '';

const identity = (state: ShowState) => ({
  posterImage: poster(state),
  seriesId: state.facts.id,
  slug: state.facts.slug,
  title: state.facts.title,
});

const seasonTotal = (state: ShowState, season: number) =>
  state.facts.seasons.find((candidate) => candidate.seasonNumber === season)
    ?.episodeCount ?? 0;

/** "3 of 15": the regular episodes watched in a season, of its episode count */
export const seasonProgress = (state: ShowState, season: number) => ({
  seasonTotal: seasonTotal(state, season),
  seasonWatched: state.watchedPerSeason.get(season) ?? 0,
});

const seasonUnwatched = (state: ShowState, season: number) =>
  state.unwatched.filter((episode) => episode.season === season);

const seasonToWatch = (state: ShowState, season: number) =>
  seasonUnwatched(state, season).length;

/** Minutes these episodes take: their own runtimes summed (`minutesFor`) */
const minutesOf = (state: ShowState, episodes: ReadonlyArray<EpisodeRef>) =>
  minutesFor(episodes, state.runtimes, state.facts.episodeRuntime);

/** One episode's minutes, null when unknown */
const minutesOfOne = (state: ShowState, episode: EpisodeRef) =>
  episodeMinutes(state.runtimes, episode, state.facts.episodeRuntime);

/**
 * Whether a show last active at `activeSince` (`activeSinceOf`) is stale
 * enough to ask about: Paused's 3 months. The overview also reads a list
 * item's place (its last watch) by it, so only stale shows are looked at.
 */
export const isStale = (activeSince: number, now: number) =>
  now - activeSince > PAUSED_AFTER;

/**
 * Waiting for the full season: a sibling of Stopped with an end date. The
 * show leaves every "watch this now" block while its next episode is in the
 * season waited for (`isSetAside`, the one rule shared with the web); it
 * comes back when the season is all out (`waitingSeason`).
 */
const isWaiting = (state: Pick<ShowState, 'nextUp' | 'waiting'>) =>
  isSetAsideByWait(state.waiting, state.nextUp?.season);

/** Out of every "watch this now" block: stopped, snoozed or waiting */
const isSetAside = (state: ShowState) =>
  isStopped(state) || state.snoozed || isWaiting(state);

/** Recency: the last watch, or the day a season waited for came out in full */
const recencyOf = (state: ShowState) =>
  Math.max(state.lastWatchedAt ?? 0, state.waited?.until ?? 0);

const byRecent = (a: ShowState, b: ShowState) => recencyOf(b) - recencyOf(a);

/** A binge day as Up next carries it ("7 of 10 out · all out Dec 18") */
const bingeOf = (binge: NonNullable<ShowState['binge']>) => ({
  count: binge.count,
  date: binge.date,
});

/** A show with an episode to watch next */
type UpNextState = ShowState & Readonly<{ nextUp: EpisodeRef }>;

/** The shows Up next lists, in its order (the runtimes play no part) */
export const upNextStates = (states: ReadonlyArray<ShowState>): UpNextState[] =>
  states
    .filter(
      (state): state is UpNextState =>
        state.nextUp !== null && !isSetAside(state),
    )
    .sort(byRecent);

export const buildUpNext = (states: ReadonlyArray<ShowState>): UpNextItem[] =>
  upNextStates(states).map((state) => {
    const next = state.nextUp;
    const toWatch = seasonToWatch(state, next.season);
    const progress = seasonProgress(state, next.season);
    const total = progress.seasonTotal;
    const bounds = seasonBounds(state.facts.seasons, next.season);
    const upcoming = state.facts.nextEpisodeToAir;
    const seasonFinale =
      next.episode === bounds.last && state.allOut.has(next.season);
    // The latest aired regular episode (TMDB's latest can be a special)
    const latest = state.progress.aired.at(-1);

    return {
      ...identity(state),
      code: codeOf(next),
      episode: next.episode,
      ...(bounds.first === 1 ? {} : { firstEpisodeNumber: bounds.first }),
      allOutSeasons: [...state.allOut.keys()]
        .filter((season) => season >= next.season)
        .sort((a, b) => a - b),
      // Up next's season airs weekly: its binge day (`bingeSeasonOf`)
      ...(state.binge && { binge: bingeOf(state.binge) }),
      // back from a wait: the day all of it came out ("All 10 out today");
      // not a season a cancellation cut short
      ...(state.waited?.season === next.season &&
        !isCutShort(state, next.season) && {
          allOutOn: state.waited.day,
        }),
      isLatest:
        latest?.seasonNumber === next.season &&
        latest.episodeNumber === next.episode,
      lastWatchedAt: state.lastWatchedAt,
      lastWatchedCode: state.lastWatched ? codeOf(state.lastWatched) : null,
      nextSeasonTba: seasonFinale && !upcoming && !isOver(state.facts),
      nextToAir: upcoming?.airDate
        ? {
            airDate: upcoming.airDate,
            episode: upcoming.episodeNumber,
            season: upcoming.seasonNumber,
          }
        : null,
      runtime: minutesOfOne(state, next),
      season: next.season,
      seasonFinale,
      seasonRuntimes: resolveSeasonMinutes(
        state.runtimes,
        next.season,
        total,
        state.facts.episodeRuntime,
        bounds.first,
      ),
      ...progress,
      // Done: the season's aired episodes, watched or skipped
      seasonDone:
        state.progress.seasons.find(
          (counts) => counts.seasonNumber === next.season,
        )?.done ?? 0,
      timeLeftMinutes: minutesOf(state, seasonUnwatched(state, next.season)),
      toWatch,
    };
  });

const isAlmostDone = (done: boolean, toGo: number) =>
  done && toGo >= 1 && toGo <= ALMOST_DONE_MAX;

/** Its next season has aired in full and only one or two are left in it */
const inAlmostDone = (state: ShowState) => {
  const season = (state.nextUp as EpisodeRef).season;
  return isAlmostDone(state.allOut.has(season), seasonToWatch(state, season));
};

export const buildAlmostDone = (
  states: ReadonlyArray<ShowState>,
): Overview['almostDone'] => {
  const candidates = states
    .filter((state) => state.nextUp && !isSetAside(state))
    .map((state) => {
      const season = (state.nextUp as EpisodeRef).season;
      return {
        // Only a season that has fully aired is close to its end
        done: state.allOut.has(season),
        season,
        state,
        toGo: seasonToWatch(state, season),
      };
    })
    .sort((a, b) => a.toGo - b.toGo || byRecent(a.state, b.state));

  const items: AlmostDoneItem[] = candidates
    .filter(({ done, toGo }) => isAlmostDone(done, toGo))
    .map(({ season, state, toGo }) => {
      const left = seasonUnwatched(state, season);
      const { first } = seasonBounds(state.facts.seasons, season);
      return {
        ...identity(state),
        code: codeOf(state.nextUp as EpisodeRef),
        ...(first === 1 ? {} : { firstEpisodeNumber: first }),
        season,
        seasonTotal: seasonTotal(state, season),
        timeLeftMinutes: minutesOf(state, left),
        toGo,
        unwatchedEpisodes: left.map((episode) => episode.episode),
      };
    });

  // The same rule as the items: a season still airing has no finish in sight
  const closest = candidates.find(
    ({ done, toGo }) => done && toGo > ALMOST_DONE_MAX,
  );
  return {
    closest:
      items.length === 0 && closest
        ? {
            seriesId: closest.state.facts.id,
            title: closest.state.facts.title,
            toGo: closest.toGo,
          }
        : null,
    items,
  };
};

/** Out now: the latest episode aired within the last 14 days */
const isOutNow = (latest: NonNullable<ShowState['latest']>, now: number) =>
  now - Date.parse(latest.airDate) <= OUT_NOW_DAYS * DAY_MS;

/**
 * The latest episode to air, as Out now reads it; for a show that is over,
 * TMDB's last aired one too (the aired rule counts a cancelled season's
 * undated episodes as aired, so `latest` can't name it)
 */
const latestOf = (state: ShowState): ShowState['latest'] => {
  const last = state.facts.lastEpisodeToAir;
  if (state.latest || !last?.airDate || !isOver(state.facts)) {
    return state.latest;
  }
  return {
    airDate: last.airDate,
    episode: last.episodeNumber,
    season: last.seasonNumber,
  };
};

/**
 * A season the show's cancellation cut short: its latest episode (`latestOf`)
 * is in it and isn't its last, and TMDB says the show is over
 */
const isCutShort = (state: ShowState, season: number) => {
  const latest = latestOf(state);
  return (
    latest?.season === season &&
    latest.episode < seasonBounds(state.facts.seasons, season).last &&
    isOver(state.facts)
  );
};

/**
 * The season that became all out within the last 14 days and has 3+
 * unwatched episodes: its last episode is the latest to air, or the last
 * one that ever will (a show cancelled with episodes left: `cancelled`,
 * counting only the episodes that made it).
 */
const completeSeason = (state: ShowState, now: number) => {
  const latest = latestOf(state);
  const since = latest ? state.allOut.get(latest.season)?.since : undefined;
  // all out before anything the facts date: long past Out now's 14 days
  if (!latest || !since) {
    return null;
  }
  const { last } = seasonBounds(state.facts.seasons, latest.season);
  const cancelled = isCutShort(state, latest.season);
  const left = seasonUnwatched(state, latest.season).filter(
    (episode) => episode.episode <= latest.episode,
  );
  // Out now from the day it became all out (three quiet weeks after its
  // last episode, when nothing else said so)
  return (latest.episode === last || cancelled) &&
    isOutNow({ ...latest, airDate: since }, now) &&
    left.length >= CATCHING_UP_MIN
    ? { airDate: since, cancelled, left, season: latest.season }
    : null;
};

export const buildOutNow = (
  states: ReadonlyArray<ShowState>,
  now: number,
): OutNowItem[] => {
  const rows: OutNowItem[] = [];

  for (const state of states) {
    if (isSetAside(state)) continue;
    const done = completeSeason(state, now);

    if (done) {
      rows.push({
        ...identity(state),
        airDate: done.airDate,
        episodes: done.left.length,
        kind: 'season-complete',
        runtimeMinutes: minutesOf(state, done.left),
        season: done.season,
        ...(done.cancelled && { cancelled: true }),
      });
      continue;
    }

    const { latest } = state;
    if (!latest) continue;
    const waiting = state.unwatched.length;
    const latestIsWaiting = state.unwatched.some(
      (episode) =>
        episode.season === latest.season && episode.episode === latest.episode,
    );
    if (
      waiting > 0 &&
      waiting < CATCHING_UP_MIN &&
      latestIsWaiting &&
      isOutNow(latest, now)
    ) {
      rows.push({
        ...identity(state),
        airDate: latest.airDate,
        code: codeOf(latest),
        episode: latest.episode,
        kind: 'episode',
        runtimeMinutes: minutesOfOne(state, latest),
        season: latest.season,
      });
    }
  }

  return rows.sort((a, b) => b.airDate.localeCompare(a.airDate));
};

const runwayOf = (state: ShowState, now: number): PremiereRunway | null => {
  const next = state.facts.nextEpisodeToAir;
  if (next?.airDate && isSeasonPremiere(next, state.facts.seasons)) {
    const daysToGo = daysBetweenUtc(todayUtc(now), next.airDate);
    if (daysToGo >= 0 && daysToGo <= WINDOW_DAYS) {
      return {
        date: next.airDate,
        daysToGo,
        season: next.seasonNumber,
        state: 'upcoming',
      };
    }
  }

  const waitingSeason = (state.nextUp as EpisodeRef).season;
  const premiered = state.facts.seasons.find(
    (season) =>
      season.seasonNumber > waitingSeason &&
      season.airDate &&
      (state.aired[season.seasonNumber] ?? 0) > 0 &&
      now - Date.parse(season.airDate) <= WINDOW_DAYS * DAY_MS,
  );
  return premiered
    ? {
        date: premiered.airDate,
        daysToGo: 0,
        season: premiered.seasonNumber,
        state: 'out',
      }
    : null;
};

export const buildCatchingUp = (
  states: ReadonlyArray<ShowState>,
  now: number,
): CatchingUpItem[] =>
  states
    .filter(
      (state) =>
        !isSetAside(state) &&
        state.nextUp &&
        state.unwatched.length >= CATCHING_UP_MIN &&
        // Almost done says it first: one block per show
        !inAlmostDone(state) &&
        !completeSeason(state, now),
    )
    .sort((a, b) => b.unwatched.length - a.unwatched.length || byRecent(a, b))
    .map((state) => ({
      ...identity(state),
      episodeRuntimes: state.unwatched
        .slice(0, 8)
        .map((episode) => minutesOfOne(state, episode) ?? 0),
      episodes: state.unwatched.slice(0, 8).map(codeOf),
      nextUp: codeOf(state.nextUp as EpisodeRef),
      runtime: state.facts.episodeRuntime,
      runtimeMinutes: minutesOf(state, state.unwatched),
      runway: runwayOf(state, now),
      waiting: state.unwatched.length,
    }));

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

/** A binge day within Coming up's window: a ticket, not a Later row */
const inWindow = (daysToGo: number) => daysToGo >= 0 && daysToGo <= WINDOW_DAYS;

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
  const { first, last } = seasonBounds(state.facts.seasons, waiting.season);
  const moved = movedFrom(waiting, date);
  const allOut = allOutDayOf(binge);
  return {
    ...identity(state),
    ...(allOut && { allOut }),
    date,
    daysToGo,
    episode: binge ? first + binge.count - 1 : last || first,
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
    if (daysToGo < 0 || daysToGo > WINDOW_DAYS) continue;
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

/** Air dates (`YYYY-MM-DD`) of shows' next episodes, by series id, read from their seasons */
export type NextAirDates = ReadonlyMap<number, string>;

const NO_DATES: NextAirDates = new Map();

/** The next episode is the latest to air, so its date is in the facts */
const nextIsLatest = (state: ShowState) =>
  state.nextUp !== null &&
  state.latest?.season === state.nextUp.season &&
  state.latest.episode === state.nextUp.episode;

/**
 * When the next episode to watch came out, when known: a season's premiere
 * and the latest episode are in the facts; any other episode's date only
 * from its season (`nextAirDates`)
 */
const nextAiredAt = (state: ShowState, nextAirDates: NextAirDates) => {
  const next = state.nextUp;
  if (!next) return Number.NaN;
  const nextAt = { episodeNumber: next.episode, seasonNumber: next.season };
  const date = isSeasonPremiere(nextAt, state.facts.seasons)
    ? state.facts.seasons.find(
        (candidate) => candidate.seasonNumber === next.season,
      )?.airDate
    : nextIsLatest(state)
      ? state.latest?.airDate
      : nextAirDates.get(state.facts.id);
  return date ? Date.parse(date) : Number.NaN;
};

/**
 * When the show last had your attention: the last watch, or the next
 * episode coming out after it (a new season, or the season back from a
 * break: waiting for it is not pausing). Its date unknown, the last watch
 * counts.
 */
const activeSinceOf = (
  state: ShowState,
  lastWatchedAt: number,
  nextAirDates: NextAirDates,
) => {
  const aired = nextAiredAt(state, nextAirDates);
  const since = Math.max(lastWatchedAt, state.waited?.until ?? 0);
  return Number.isNaN(aired) ? since : Math.max(since, aired);
};

/**
 * Whether Paused may ask about the show: never once stopped, while snoozed
 * (an expired snooze asks again: its "back in 3 months") or while it waits
 * for the full season (counted from the binge day after); Keep asks again
 * only once the show was watched after Keep and went stale again
 */
const mayAsk = (
  state: Pick<
    ShowState,
    'lastWatchedAt' | 'nextUp' | 'paused' | 'pausedAt' | 'snoozed' | 'waiting'
  >,
) =>
  !isStopped(state) &&
  !state.snoozed &&
  !isWaiting(state) &&
  (state.paused !== 'keep' ||
    (state.pausedAt ?? 0) < (state.lastWatchedAt ?? 0));

/**
 * Whether reading the next episode's air date (its season, cached) can take
 * the show out of Paused: stale by what the facts know, the next episode's
 * date not in them, and something aired within the 3 months (else no
 * next episode can be recent).
 */
export const needsNextAirDate = (state: ShowState, now: number) => {
  if (state.lastWatchedAt === null || !state.nextUp || !mayAsk(state)) {
    return false;
  }
  if (!isStale(activeSinceOf(state, state.lastWatchedAt, NO_DATES), now)) {
    return false;
  }
  const next = state.nextUp;
  const nextAt = { episodeNumber: next.episode, seasonNumber: next.season };
  if (isSeasonPremiere(nextAt, state.facts.seasons) || nextIsLatest(state)) {
    return false;
  }
  const latest = state.latest?.airDate ?? state.facts.lastEpisodeToAir?.airDate;
  return latest !== undefined && !isStale(Date.parse(latest), now);
};

export const buildPaused = (
  states: ReadonlyArray<ShowState>,
  now: number,
  nextAirDates: NextAirDates = NO_DATES,
): PausedItem[] =>
  states
    .filter((state) => {
      if (state.lastWatchedAt === null || !state.lastWatched) return false;
      const activeSince = activeSinceOf(
        state,
        state.lastWatchedAt,
        nextAirDates,
      );
      if (!isStale(activeSince, now)) return false;
      return mayAsk(state);
    })
    .sort(byRecent)
    .map((state) => ({
      ...identity(state),
      lastWatchedAt: state.lastWatchedAt as number,
      lastWatchedCode: codeOf(state.lastWatched as EpisodeRef),
    }));
