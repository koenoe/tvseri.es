import {
  CONNECTION_SERVICES,
  type ConnectionService,
  isServiceSource,
  type NotificationKind,
  type PushData,
  type WatchSource,
} from '@tvseri.es/schemas';
import { DAY_MS, dayKeyIn, daysBetweenUtc } from '@tvseri.es/utils';

import { type EveningNews, type EveningWindow, eveningNews } from './evening';
import {
  datedNewsOf,
  datedSeasonOf,
  finishedNewsOf,
  type MorningNews,
} from './morning';
import { type NotifyShow, stateAt } from './shows';
import { eveningOf, type Slot } from './slots';
import { type StoppedReason, stoppedWords } from './syncWords';
import { eveningWords, morningWords, pictureOf, type Words } from './words';

/**
 * What a member has been told, so nothing is said twice, and what they know
 * already, so nothing old is said at all
 */
export type Told = Readonly<{
  /** Series they are caught up on: the season whose date is known, 0 for none yet */
  dates: Readonly<Record<string, number>>;
  /** Series: the season they heard they finished */
  finished: Readonly<Record<string, number>>;
  /** Services that stopped: when the first message went, and how many have */
  stopped: Readonly<
    Partial<Record<ConnectionService, Readonly<{ at: number; times: number }>>>
  >;
  /** A morning's news that made way for that evening's, and since which day */
  waiting: Readonly<{
    news: ReadonlyArray<Readonly<{ id: number; what: MorningNews['what'] }>>;
    since: string;
  }> | null;
  /** The day of the last message about a series, on the member's clock */
  seriesDay: string | null;
  /** The last evening looked at: the next one starts where it ended */
  evening: number;
}>;

/** Before anything is told: what is known now is known */
export const nothingTold = (now: number): Told => ({
  dates: {},
  evening: now,
  finished: {},
  seriesDay: null,
  stopped: {},
  waiting: null,
});

export type Message = Readonly<{
  data: PushData;
  /** Apple keeps trying to deliver it until then (epoch ms) */
  expiresAt: number;
  /** One message per id on a phone: sent twice, it replaces itself */
  id: string;
  thread: 'followers' | 'series' | 'syncs';
  words: Words;
}>;

export type Member = Readonly<{
  off: ReadonlySet<NotificationKind>;
  /** The series they follow, in their order; stopped ones left out */
  shows: ReadonlyArray<NotifyShow>;
  /** When they turned notifications on: nothing before it is news */
  since: number;
  told: Told;
  zone: string;
}>;

/** A connected service, as the morning reads it */
export type SyncState = Readonly<{
  lastSyncedAt: number | null;
  service: ConnectionService;
  /** Why it stopped, when only the member can fix it */
  stopped: StoppedReason | null;
}>;

type MorningMember = Member &
  Readonly<{
    favourites: ReadonlySet<number>;
    /** When each service was connected: what was watched before is no news */
    linkedAt: ReadonlyMap<WatchSource, number>;
    syncs: ReadonlyArray<SyncState>;
  }>;

type Plan = Readonly<{ messages: ReadonlyArray<Message>; told: Told }>;

/** An outage longer than this is not made up for */
const MAX_WINDOW_MS = 3 * DAY_MS;

const windowOf = ({ since, told }: Member, to: number): EveningWindow => ({
  from: Math.max(told.evening, since, to - MAX_WINDOW_MS),
  to,
});

const KIND_OF = {
  complete: 'seasons',
  dated: 'seasons',
  episode: 'episodes',
  finished: 'finished',
  starts: 'seasons',
} as const satisfies Record<
  EveningNews['what'] | MorningNews['what'],
  NotificationKind
>;

const wanted =
  ({ off }: Member) =>
  (news: Readonly<{ what: keyof typeof KIND_OF }>) =>
    !off.has(KIND_OF[news.what]);

const eveningNewsFor = (member: Member, to: number) =>
  eveningNews(member.shows, windowOf(member, to)).filter(wanted(member));

const clockOf = (slot: Slot, zone: string) => ({
  now: slot.at,
  today: slot.day,
  zone,
});

// ── Finished, and a date ────────────────────────────────────────────────

/** A sync brings a watch in this long after it at most, or it is old news */
const FILLED_IN_MS = 3 * DAY_MS;

/**
 * A sync or Plex marked the last episode, lately, since notifications went on
 * and since that service was connected: a history that comes in whole
 * finishes nothing
 */
const wasFilledIn = (
  show: NotifyShow,
  { linkedAt, since }: MorningMember,
  now: number,
) => {
  const { lastWatchedAt, lastWatchedSource } = stateAt(show, now);
  return (
    lastWatchedAt !== null &&
    lastWatchedSource !== null &&
    isServiceSource(lastWatchedSource) &&
    lastWatchedAt >
      Math.max(since, now - FILLED_IN_MS, linkedAt.get(lastWatchedSource) ?? 0)
  );
};

/** A series over for good leads, then a date, then a finished season */
const rankOf = (news: MorningNews) =>
  news.what === 'dated' ? 1 : news.over ? 0 : 2;

/** Told dates as they are now; a series they no longer follow drops out */
const datesNow = (member: Member, now: number): Told['dates'] =>
  Object.fromEntries(
    member.shows.flatMap((show) => {
      const season = datedSeasonOf(show, now);
      return season === null ? [] : [[show.facts.id, season] as const];
    }),
  );

const freshNews = (
  member: MorningMember,
  dates: Told['dates'],
  now: number,
): MorningNews[] =>
  member.shows.flatMap((show): MorningNews[] => {
    const { id } = show.facts;
    const finished = finishedNewsOf(show, now);
    if (
      finished &&
      member.told.finished[id] !== finished.season &&
      wasFilledIn(show, member, now)
    ) {
      return [finished];
    }
    const dated =
      member.told.dates[id] === 0 && (dates[id] ?? 0) > 0
        ? datedNewsOf(show, now)
        : null;
    return dated ? [dated] : [];
  });

/** What waited, as it reads by now; gone when it no longer holds */
const waitedNews = (member: Member, now: number): MorningNews[] =>
  (member.told.waiting?.news ?? []).flatMap(({ id, what }) => {
    const show = member.shows.find((candidate) => candidate.facts.id === id);
    const news =
      show &&
      (what === 'dated' ? datedNewsOf(show, now) : finishedNewsOf(show, now));
    return news ? [news] : [];
  });

const morningMessage = (
  news: readonly [MorningNews, ...MorningNews[]],
  member: Member,
  slot: Slot,
  favourites: ReadonlySet<number> | null,
): Message => {
  const [lead] = news;
  const { id } = lead.facts;
  const picture = pictureOf(lead.facts);
  return {
    data: {
      ...(lead.what === 'finished' &&
        favourites &&
        !favourites.has(id) && { favourite: id }),
      kind: KIND_OF[lead.what],
      open: { screen: 'series', seriesId: id },
      ...(picture && { picture }),
    },
    expiresAt: slot.at + DAY_MS / 2,
    id: `series:${slot.day}`,
    thread: 'series',
    words: morningWords(news, clockOf(slot, member.zone)),
  };
};

const isAny = <T>(items: ReadonlyArray<T>): items is readonly [T, ...T[]] =>
  items.length > 0;

// ── Syncs that stopped ──────────────────────────────────────────────────

/** Days after the first message for the second and the third, its last */
const AGAIN_AFTER_DAYS = [3, 14];

type Reminder = Readonly<{
  days: number;
  reason: StoppedReason;
  service: ConnectionService;
  /** 1, 2 or 3 */
  time: number;
}>;

const remindersOf = (
  { off, syncs, told, zone }: MorningMember,
  slot: Slot,
): Readonly<{ due: ReadonlyArray<Reminder>; stopped: Told['stopped'] }> => {
  const due: Reminder[] = [];
  const stopped: Partial<
    Record<ConnectionService, { at: number; times: number }>
  > = {};
  for (const { lastSyncedAt, service, stopped: reason } of syncs) {
    const before = told.stopped[service];
    if (!reason) {
      // Kept until a sync has run since: its end says "is back"
      if (before && (lastSyncedAt ?? 0) < before.at) {
        stopped[service] = before;
      }
      continue;
    }
    if (off.has('syncs')) {
      continue;
    }
    if (!before) {
      stopped[service] = { at: slot.at, times: 1 };
      due.push({ days: 0, reason, service, time: 1 });
      continue;
    }
    const days = daysBetweenUtc(dayKeyIn(before.at, zone), slot.day);
    const after = AGAIN_AFTER_DAYS[before.times - 1];
    const isDue = after !== undefined && days >= after;
    stopped[service] = isDue ? { ...before, times: before.times + 1 } : before;
    if (isDue) {
      due.push({ days, reason, service, time: before.times + 1 });
    }
  }
  return { due, stopped };
};

/** One message for the services that say the same thing */
const reminderMessages = (
  due: ReadonlyArray<Reminder>,
  slot: Slot,
): Message[] => {
  const groupOf = ({ reason, time }: Reminder) =>
    time === 1 ? reason : `again-${time}`;
  return [...new Set(due.map(groupOf))].map((group) => {
    const reminders = due.filter((reminder) => groupOf(reminder) === group);
    const [first] = reminders as [Reminder, ...Reminder[]];
    const services = CONNECTION_SERVICES.filter((service) =>
      reminders.some((reminder) => reminder.service === service),
    );
    return {
      data: {
        kind: 'syncs',
        open: { screen: 'connection', service: services[0] ?? first.service },
      },
      expiresAt: slot.at + DAY_MS,
      id: `syncs:${slot.day}:${group}`,
      thread: 'syncs',
      words: stoppedWords(services, first),
    };
  });
};

/** The red 1 on the icon: a sync only the member can start again */
export const badgeOf = (
  syncs: ReadonlyArray<SyncState>,
  off: ReadonlySet<NotificationKind>,
): 0 | 1 =>
  !off.has('syncs') && syncs.some((sync) => sync.stopped !== null) ? 1 : 0;

// ── The two times of day ────────────────────────────────────────────────

/**
 * 9:00: what happened to the member. Stopped syncs, each by its own days; and
 * what they finished or got a date for, unless something of theirs comes out
 * tonight: never two messages about series on one day, so it waits for
 * tomorrow, and after that goes along with the evening's (`planEvening`).
 */
export const planMorning = (member: MorningMember, slot: Slot): Plan => {
  const { told } = member;
  const now = slot.at;
  const { due, stopped } = remindersOf(member, slot);
  const dates = datesNow(member, now);
  const fresh = freshNews(member, dates, now);
  const waited = waitedNews(member, now);
  const news = [
    ...waited,
    ...fresh.filter(
      (item) => !waited.some((other) => other.facts.id === item.facts.id),
    ),
  ]
    .filter(wanted(member))
    .sort((a, b) => rankOf(a) - rankOf(b));

  const makesWay =
    news.length > 0 &&
    eveningNewsFor(member, eveningOf(slot.day, member.zone)).length > 0;
  const tells = isAny(news) && !makesWay;
  return {
    messages: [
      ...reminderMessages(due, slot),
      ...(tells ? [morningMessage(news, member, slot, member.favourites)] : []),
    ],
    told: {
      ...told,
      dates,
      finished: {
        ...told.finished,
        ...Object.fromEntries(
          fresh.flatMap((item) =>
            item.what === 'finished' ? [[item.facts.id, item.season]] : [],
          ),
        ),
      },
      seriesDay: tells ? slot.day : told.seriesDay,
      stopped,
      waiting: makesWay
        ? {
            news: news.map((item) => ({ id: item.facts.id, what: item.what })),
            since: told.waiting?.since ?? slot.day,
          }
        : null,
    },
  };
};

type EveningPlan = Plan &
  Readonly<{
    /** The season that leads as complete, for how long it still is */
    complete: Extract<EveningNews, { what: 'complete' }> | null;
  }>;

/** The complete season an evening leads with: its words need its runtimes */
export const leadsWithComplete = (
  member: Member,
  slot: Slot,
): EveningPlan['complete'] => {
  const [lead] = eveningNewsFor(member, slot.at);
  return lead?.what === 'complete' ? lead : null;
};

/**
 * 18:00: what came out since the evening before, in one message, with a
 * morning's news that waited a day already. After a message about a series
 * that morning (the member watched on during the day) it all moves to the
 * next evening.
 */
export const planEvening = (
  member: Member,
  slot: Slot,
  minutesLeft: number | null,
): Plan => {
  const { told, zone } = member;
  const news = eveningNewsFor(member, slot.at);
  if (told.seriesDay === slot.day) {
    return news.length > 0
      ? { messages: [], told }
      : { messages: [], told: { ...told, evening: slot.at } };
  }
  const isLate = told.waiting !== null && told.waiting.since < slot.day;
  const waited = isLate
    ? waitedNews(member, slot.at)
        .filter(wanted(member))
        .sort((a, b) => rankOf(a) - rankOf(b))
    : [];
  const after: Told = {
    ...told,
    evening: slot.at,
    waiting: isLate ? null : told.waiting,
  };
  if (!isAny(news)) {
    return isAny(waited)
      ? {
          messages: [morningMessage(waited, member, slot, null)],
          told: { ...after, seriesDay: slot.day },
        }
      : { messages: [], told: after };
  }
  const [lead, ...rest] = news;
  const picture = pictureOf(lead.facts);
  return {
    messages: [
      {
        data: {
          kind: KIND_OF[lead.what],
          open:
            lead.what === 'episode' || rest.length > 0
              ? { day: lead.day, screen: 'calendar' }
              : { screen: 'series', seriesId: lead.facts.id },
          ...(picture && { picture }),
        },
        expiresAt: slot.at + DAY_MS / 2,
        id: `series:${slot.day}`,
        thread: 'series',
        words: eveningWords(news, {
          clock: clockOf(slot, zone),
          minutesLeft,
          waited,
        }),
      },
    ],
    told: { ...after, seriesDay: slot.day },
  };
};
