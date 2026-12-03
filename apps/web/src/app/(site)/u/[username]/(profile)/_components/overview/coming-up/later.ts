import {
  episodeCode,
  type HeldLaterItem,
  seasonCode,
  type WaitingForItem,
} from '@tvseri.es/schemas';
import { daysBetweenUtc, plural, todayUtc } from '@tvseri.es/utils';

import { formatAirWeekdayDate } from '@/lib/format/airDate';
import { finishedLabel } from '@/lib/format/finished';
import {
  laterWaitingText,
  NO_END_DATE,
  startsText,
} from '@/lib/series/bingeCopy';

/** One line of a Later row: its words, with the binge glyph before a held season's wait */
export type LaterText = Readonly<{ glyph: boolean; text: string }>;

/**
 * A Later row: a finished show coming back after Coming up's 30 days
 * (pink), or a season waited for whose binge day is past them or not dated
 * (cyan). The 4px line runs from finishing the show (or choosing to wait)
 * to the day the row counts to, filled to today.
 */
export type LaterRow = Readonly<{
  /** `held-` or `back-` and the show: a show is in Later once */
  key: string;
  seriesId: number;
  slug: string;
  title: string;
  posterImage: string;
  tone: 'cyan' | 'pink';
  /** "44 days to go"; null with no day to count to */
  toGo: string | null;
  /** The line's fill, 0 to 100 */
  at: number;
  /** A day to count to: the line runs to it, else it fades out */
  dated: boolean;
  /** The day it counts to and what comes then ("S05 · Jan 15, 2027") */
  lead: LaterText;
  /** The fact beside it ("Finished Mar 2026", "Starts Jan 15"), dropped first when short of room */
  aside: LaterText | null;
  /** The line as a picture's name */
  label: string;
  /** `YYYY-MM-DD` the row is placed by; null last */
  date: string | null;
}>;

/** An undated line stops a little way in, then fades */
const UNDATED = 12;

/** Today's place between `from` (ms) and the day `to` (`YYYY-MM-DD`), 0 to 100 */
const along = (from: number | undefined, to: string, now: number) => {
  if (!from) return UNDATED;
  const total = Date.parse(to) - from;
  if (total <= 0) return 100;
  return Math.min(100, Math.max(0, ((now - from) / total) * 100));
};

const toGoOf = (date: string, now: number) =>
  `${plural(daysBetweenUtc(todayUtc(now), date), 'day')} to go`;

const plain = (text: string): LaterText => ({ glyph: false, text });
const waitFact = (text: string): LaterText => ({ glyph: true, text });

/**
 * What a finished show waits for: a season ("S03"), or, in a season that
 * is already airing, its finale or its next episode ("S02E07")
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

/** A held season's row key: the server's and the tab's are the same row */
export const heldKey = (seriesId: number) => `held-${seriesId}`;

const identity = (item: HeldLaterItem | WaitingForItem) => ({
  posterImage: item.posterImage,
  seriesId: item.seriesId,
  slug: item.slug,
  title: item.title,
});

const backRow = (
  item: WaitingForItem & { nextDate: string },
  now: number,
): LaterRow => {
  const finished = item.finishedAt ? finishedLabel(item.finishedAt, now) : null;
  const lead = `${awaited(item)} · ${formatAirWeekdayDate(item.nextDate, now)}`;
  const at = along(item.finishedAt, item.nextDate, now);
  return {
    ...identity(item),
    aside: finished ? plain(finished) : null,
    at,
    date: item.nextDate,
    dated: true,
    key: `back-${item.seriesId}`,
    label: `${finished ?? 'Finished'}, ${lead}; today ${Math.round(at)}% of the way`,
    lead: plain(lead),
    toGo: toGoOf(item.nextDate, now),
    tone: 'pink',
  };
};

/**
 * A held season counts to its binge day ("Waiting · all 8 out Mar 5,
 * 2027", "Starts Jan 15" beside it before the premiere); with no end date
 * to its premiere ("S03 · starts Jan 7, 2027", "All out: no date yet"
 * beside it); airing with no end date, to nothing
 */
const heldRow = (item: HeldLaterItem, now: number): LaterRow => {
  const shared = {
    ...identity(item),
    key: heldKey(item.seriesId),
    tone: 'cyan' as const,
  };
  if (item.date) {
    const lead = laterWaitingText(item.count, item.date, now);
    const at = along(item.since, item.date, now);
    return {
      ...shared,
      aside: item.starts ? plain(startsText(item.starts)) : null,
      at,
      date: item.date,
      dated: true,
      label: `${lead}; today ${Math.round(at)}% of the way`,
      lead: waitFact(lead),
      toGo: toGoOf(item.date, now),
    };
  }
  if (item.starts) {
    const lead = `${seasonCode(item.season)} · starts ${formatAirWeekdayDate(item.starts, now)}`;
    const at = along(item.since, item.starts, now);
    return {
      ...shared,
      aside: waitFact(NO_END_DATE),
      at,
      date: item.starts,
      dated: true,
      label: `${lead}, waiting for the full season; today ${Math.round(at)}% of the way`,
      lead: plain(lead),
      toGo: toGoOf(item.starts, now),
    };
  }
  return {
    ...shared,
    aside: null,
    at: UNDATED,
    date: null,
    dated: false,
    label: `Waiting for the full season, ${NO_END_DATE}`,
    lead: waitFact(NO_END_DATE),
    toGo: null,
  };
};

const byDate = (a: LaterRow, b: LaterRow) =>
  a.date === b.date
    ? 0
    : a.date === null
      ? 1
      : b.date === null
        ? -1
        : a.date.localeCompare(b.date);

/**
 * Coming up's Later rows, near to far, the undated last: the finished
 * shows' dated returns (the renewed ones with no date are the calendar's)
 * and the held seasons, a show once (its held season wins)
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
