import {
  episodeCode,
  type HeldLaterItem,
  seasonCode,
  type WaitingForItem,
} from '@tvseri.es/schemas';
import {
  caughtUpState,
  daysBetweenUtc,
  plural,
  todayUtc,
} from '@tvseri.es/utils';

import { formatAirWeekdayDate } from '@/lib/format/airDate';
import { caughtUpLabel, caughtUpWord } from '@/lib/format/finished';
import { laterWaitingText, startsText } from '@/lib/series/bingeCopy';

/** One line of a Later row: its words, with the binge glyph before a held season's wait */
export type LaterText = Readonly<{
  glyph: boolean;
  text: string;
  /** The words on a phone, when they differ */
  short?: string;
}>;

/**
 * A Later row: a caught-up series coming back after Coming up's 30 days
 * (pink), or a season waited for whose binge day is past them (cyan). The
 * 4px line runs from catching up (or choosing to wait) to the day the row
 * counts to, filled to today.
 */
export type LaterRow = Readonly<{
  /** `held-` or `back-` and the show: a show is in Later once */
  key: string;
  seriesId: number;
  slug: string;
  title: string;
  posterImage: string;
  tone: 'cyan' | 'pink';
  /** "44 days to go" */
  toGo: string;
  /** The line's fill, 0 to 100 */
  at: number;
  /** The day it counts to and what comes then ("S05 · Jan 15, 2027") */
  lead: LaterText;
  /** The fact beside it ("Up to date since Mar 2026", "Starts Jan 15"), dropped first when short of room */
  aside: LaterText | null;
  /** The line as a picture's name */
  label: string;
  /** `YYYY-MM-DD` the row is placed by */
  date: string;
}>;

/** A line with no start (caught up before the day was kept) stops a little way in */
const NO_START = 12;

/** Today's place between `from` (ms) and the day `to` (`YYYY-MM-DD`), 0 to 100 */
const along = (from: number | undefined, to: string, now: number) => {
  if (!from) return NO_START;
  const total = Date.parse(to) - from;
  if (total <= 0) return 100;
  return Math.min(100, Math.max(0, ((now - from) / total) * 100));
};

const toGoOf = (date: string, now: number) =>
  `${plural(daysBetweenUtc(todayUtc(now), date), 'day')} to go`;

const plain = (text: string): LaterText => ({ glyph: false, text });

/**
 * What a caught-up series waits for: a season ("S03"), or, in a season
 * that is already airing, its finale or its next episode ("S02E07")
 */
const awaited = (item: WaitingForItem) => {
  if (item.nextKind === 'season-finale') return 'Season finale';
  if (item.nextKind === 'episode' && item.nextEpisode) {
    return episodeCode({
      episodeNumber: item.nextEpisode,
      seasonNumber: item.nextSeason,
    });
  }
  return seasonCode(item.nextSeason);
};

const identity = (item: HeldLaterItem | WaitingForItem) => ({
  posterImage: item.posterImage,
  seriesId: item.seriesId,
  slug: item.slug,
  title: item.title,
});

/** A series with a return to wait for runs on: caught up on it is Up to date */
const CAUGHT_UP = caughtUpState({ over: false });

const backRow = (
  item: WaitingForItem & { nextDate: string },
  now: number,
): LaterRow => {
  // `finishedAt` is the day the viewer caught up
  const since = item.finishedAt
    ? caughtUpLabel(CAUGHT_UP, item.finishedAt, now)
    : null;
  const lead = `${awaited(item)} · ${formatAirWeekdayDate(item.nextDate, now)}`;
  const at = along(item.finishedAt, item.nextDate, now);
  return {
    ...identity(item),
    aside: since ? plain(since) : null,
    at,
    date: item.nextDate,
    key: `back-${item.seriesId}`,
    label: `${since ?? caughtUpWord(CAUGHT_UP)}, ${lead}; today ${Math.round(at)}% of the way`,
    lead: plain(lead),
    toGo: toGoOf(item.nextDate, now),
    tone: 'pink',
  };
};

/**
 * A held season counts to its binge day ("Waiting to binge · all 8 out Mar
 * 5, 2027"), "Starts Jan 15" beside it before the premiere
 */
const heldRow = (item: HeldLaterItem, now: number): LaterRow => {
  const { short, text: lead } = laterWaitingText(item.count, item.date, now);
  const at = along(item.since, item.date, now);
  return {
    ...identity(item),
    aside: item.starts ? plain(startsText(item.starts)) : null,
    at,
    date: item.date,
    key: `held-${item.seriesId}`,
    label: `${lead}; today ${Math.round(at)}% of the way`,
    lead: { glyph: true, short, text: lead },
    toGo: toGoOf(item.date, now),
    tone: 'cyan',
  };
};

const byDate = (a: LaterRow, b: LaterRow) => a.date.localeCompare(b.date);

/**
 * Coming up's Later rows, near to far: the caught-up series' dated returns
 * (the renewed ones with no date are the calendar's) and the held seasons
 * with a binge day, a show once (its held season wins)
 */
export function laterRows(
  finished: ReadonlyArray<WaitingForItem>,
  held: ReadonlyArray<HeldLaterItem>,
  now: number,
): ReadonlyArray<LaterRow> {
  const heldIds = new Set(held.map((item) => item.seriesId));
  const back = finished.flatMap((item) =>
    item.state === 'dated' && item.nextDate && !heldIds.has(item.seriesId)
      ? [backRow({ ...item, nextDate: item.nextDate }, now)]
      : [],
  );
  return [...back, ...held.map((item) => heldRow(item, now))].sort(byDate);
}
