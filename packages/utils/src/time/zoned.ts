import { DAY_MS } from './utc';

/**
 * Wall-clock time in an IANA time zone, for the days the API counts stats in
 * and the web's History diary and "when" lines. Pure and deterministic for a
 * given zone, so a server and a browser agree whatever their own zone is.
 * One cached formatter per zone.
 */

const formatters = new Map<string, Intl.DateTimeFormat>();

const formatterFor = (timeZone: string) => {
  let formatter = formatters.get(timeZone);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat('en-US', {
      day: '2-digit',
      hour: '2-digit',
      hourCycle: 'h23',
      minute: '2-digit',
      month: '2-digit',
      second: '2-digit',
      timeZone,
      weekday: 'short',
      year: 'numeric',
    });
    formatters.set(timeZone, formatter);
  }
  return formatter;
};

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

export type ZonedParts = Readonly<{
  year: number;
  /** 1–12 */
  month: number;
  day: number;
  /** 0–23 */
  hour: number;
  minute: number;
  second: number;
  /** 0 = Monday … 6 = Sunday */
  weekday: number;
}>;

type Recent = Readonly<{ ms: number; timeZone: string; parts: ZonedParts }>;

/**
 * The last two answers: a line asks for the same two instants in turn (a
 * moment's day and clock time, and "now" for the day ladder), so a list of
 * them formats each moment once, not three times (`formatToParts` is the
 * cost: about 3 µs a call)
 */
let recent: [Recent | null, Recent | null] = [null, null];

/** The wall-clock date and time of an instant in a zone */
export function zonedParts(ms: number, timeZone: string): ZonedParts {
  const [first, second] = recent;
  if (first?.ms === ms && first.timeZone === timeZone) {
    return first.parts;
  }
  // the latest first, so the pair a line alternates between stays
  const hit =
    second?.ms === ms && second.timeZone === timeZone
      ? second
      : { ms, parts: partsOf(ms, timeZone), timeZone };
  recent = [hit, first];
  return hit.parts;
}

function partsOf(ms: number, timeZone: string): ZonedParts {
  const parts: Record<string, string> = {};
  for (const part of formatterFor(timeZone).formatToParts(ms)) {
    parts[part.type] = part.value;
  }
  return {
    day: Number(parts.day),
    hour: Number(parts.hour),
    minute: Number(parts.minute),
    month: Number(parts.month),
    second: Number(parts.second),
    weekday: WEEKDAYS.indexOf(parts.weekday ?? ''),
    year: Number(parts.year),
  };
}

const pad2 = (n: number) => String(n).padStart(2, '0');

/** `YYYY-MM-DD`: the day an instant falls on in the zone */
export function dayKeyIn(ms: number, timeZone: string): string {
  const { day, month, year } = zonedParts(ms, timeZone);
  return `${year}-${pad2(month)}-${pad2(day)}`;
}

/** The zone's offset from UTC at an instant, in ms (BST: +3,600,000) */
const offsetAt = (ms: number, timeZone: string) => {
  const { day, hour, minute, month, second, year } = zonedParts(ms, timeZone);
  const asUtc = Date.UTC(year, month - 1, day, hour, minute, second);
  return asUtc - (ms - (((ms % 1000) + 1000) % 1000));
};

/**
 * The zone's offset from UTC at an instant, in minutes east (BST: 60):
 * `getTimezoneOffset()` with the sign turned, in any zone
 */
export const offsetIn = (ms: number, timeZone: string): number =>
  offsetAt(ms, timeZone) / 60_000 + 0;

/** A wall-clock date and time; `month` 1–12, and a day past the month's end rolls on */
type WallTime = Readonly<{
  year: number;
  month: number;
  day: number;
  hour?: number;
  minute?: number;
  second?: number;
  millisecond?: number;
}>;

/**
 * The instant a wall-clock time falls on in the zone, as `new Date(y, m, d,
 * h…)` gives it in a runtime in that zone: a time that comes twice (the
 * clocks go back) is the first; a time the clocks skip is read at the offset
 * before the change, so it lands that much later (London's 01:30 on the
 * spring day is 02:30 BST). The offsets a day either side of it are the
 * ones before and after the change, with at most one change between them.
 */
export function instantIn(
  {
    day,
    hour = 0,
    millisecond = 0,
    minute = 0,
    month,
    second = 0,
    year,
  }: WallTime,
  timeZone: string,
): number {
  const wall = Date.UTC(
    year,
    month - 1,
    day,
    hour,
    minute,
    second,
    millisecond,
  );
  const before = wall - offsetAt(wall - DAY_MS, timeZone);
  const after = wall - offsetAt(wall + DAY_MS, timeZone);
  const fits = [before, after].filter(
    (at) => at + offsetAt(at, timeZone) === wall,
  );
  return fits.length > 0 ? Math.min(...fits) : before;
}

/**
 * The instant a local day (`YYYY-MM-DD`) starts in the zone: its midnight,
 * or where the clocks skip midnight the first instant after it (Santiago:
 * the day starts at 01:00), and where midnight comes twice (Amman until
 * 2022) the first one.
 */
export function startOfDayIn(dayKey: string, timeZone: string): number {
  const [year = 1970, month = 1, day = 1] = dayKey.split('-').map(Number);
  return instantIn({ day, month, year }, timeZone);
}
