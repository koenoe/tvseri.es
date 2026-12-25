import { addDaysUtc, dayKeyIn, instantIn } from '@tvseri.es/utils';

/**
 * When a member is told things, on their own clock: what happened to them at
 * 9:00, what they can watch at 18:00, and anything that can't wait between
 * 9:00 and 22:00.
 */
const MORNING = 9;
const EVENING = 18;
const NIGHT = 22;

export type Slot = Readonly<{
  at: number;
  /** The member's day, `YYYY-MM-DD` */
  day: string;
  kind: 'evening' | 'morning';
}>;

const atHour = (day: string, hour: number, zone: string) => {
  const [year, month, date] = day.split('-').map(Number) as [
    number,
    number,
    number,
  ];
  return instantIn({ day: date, hour, month, year }, zone);
};

const slotsOf = (day: string, zone: string): Slot[] => [
  { at: atHour(day, MORNING, zone), day, kind: 'morning' },
  { at: atHour(day, EVENING, zone), day, kind: 'evening' },
];

const around = (now: number, zone: string) => {
  const today = dayKeyIn(now, zone);
  return [addDaysUtc(today, -1), today, addDaysUtc(today, 1)].flatMap((day) =>
    slotsOf(day, zone),
  );
};

/** The slot `now` is in or past */
export const lastSlot = (now: number, zone: string): Slot =>
  around(now, zone)
    .filter((slot) => slot.at <= now)
    .at(-1) as Slot;

export const nextSlot = (now: number, zone: string): Slot =>
  around(now, zone).find((slot) => slot.at > now) as Slot;

/** That day's 18:00 */
export const eveningOf = (day: string, zone: string): number =>
  atHour(day, EVENING, zone);

/** Whether something may be told right now: never at night */
export const isAwake = (now: number, zone: string): boolean => {
  const today = dayKeyIn(now, zone);
  return (
    now >= atHour(today, MORNING, zone) && now < atHour(today, NIGHT, zone)
  );
};
