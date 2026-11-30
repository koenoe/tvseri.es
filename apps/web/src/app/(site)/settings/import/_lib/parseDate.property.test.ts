import fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import { type DateOrder, detectDateOrder, parseDate } from './parseDate';

fc.configureGlobal({ numRuns: 300, seed: 20261130 });

const NOW = new Date(2026, 10, 30, 9, 15).getTime();
const DAY_MS = 24 * 60 * 60 * 1000;

const noon = (year: number, month: number, day: number) =>
  new Date(year, month - 1, day, 12).getTime();

type Day = Readonly<{ day: number; month: number; year: number }>;

/** A real calendar day, 1990 to 2099 */
const toDay = (date: Date): Day => ({
  day: date.getDate(),
  month: date.getMonth() + 1,
  year: date.getFullYear(),
});

/** A day from 1990 to 2099, often one around today and the 2000 bound */
const day = fc
  .oneof(
    fc.date({
      max: new Date(2099, 11, 31),
      min: new Date(1990, 0, 1),
      noInvalidDate: true,
    }),
    fc
      .integer({ max: 3, min: -3 })
      .map((offset) => new Date(NOW + offset * DAY_MS)),
    fc
      .integer({ max: 2, min: -2 })
      .map((offset) => new Date(2000, 0, 1 + offset)),
  )
  .map(toDay);

const pad = (n: number) => String(n).padStart(2, '0');

/** What the day should parse to: the reason it's refused, or its noon */
const expected = ({ day: d, month, year }: Day) => {
  if (year < 2000) {
    return { error: 'before-2000' };
  }
  const at = noon(year, month, d);
  return at > NOW + DAY_MS ? { error: 'future' } : { watchedAt: at };
};

const formats: ReadonlyArray<
  Readonly<{
    order: DateOrder;
    format: (d: Day) => string;
    years: (year: number) => boolean;
  }>
> = [
  {
    format: (d) => `${d.year}-${pad(d.month)}-${pad(d.day)}`,
    order: 'iso',
    years: () => true,
  },
  {
    format: (d) => `${d.month}/${d.day}/${pad(d.year % 100)}`,
    order: 'mdy',
    years: (year) => year >= 2000,
  },
  {
    format: (d) => `${d.day}.${d.month}.${d.year}`,
    order: 'dmy',
    years: () => true,
  },
];

describe('import-26: an accepted date is in range, at local noon', () => {
  it('formats then parses back to the day, refused exactly for the right reason', () => {
    fc.assert(
      fc.property(
        day,
        fc.constantFrom(...formats),
        (d, { format, order, years }) => {
          fc.pre(years(d.year));
          const result = parseDate(format(d), order, NOW);
          expect(result).toEqual(expected(d));
        },
      ),
    );
  });

  it('whatever it reads, an accepted time is between 2000 and a day from now', () => {
    const anyCell = fc.oneof(
      fc.string(),
      day.map((d) => `${d.day}/${d.month}/${d.year}`),
      day.map((d) => `${d.day} Mar ${d.year}`),
      fc.date({ noInvalidDate: false }),
      fc.integer(),
    );
    fc.assert(
      fc.property(
        anyCell,
        fc.constantFrom<DateOrder>('dmy', 'mdy', 'iso', 'unknown'),
        (cell, order) => {
          const result = parseDate(cell, order, NOW);
          if ('error' in result) {
            expect(['not-a-date', 'before-2000', 'future']).toContain(
              result.error,
            );
            return;
          }
          if (result.watchedAt === null) {
            expect(String(cell).trim()).toBe('');
            return;
          }
          expect(
            new Date(result.watchedAt).getFullYear(),
          ).toBeGreaterThanOrEqual(2000);
          expect(result.watchedAt).toBeLessThanOrEqual(NOW + DAY_MS);
          if (!(cell instanceof Date)) {
            expect(new Date(result.watchedAt).getHours()).toBe(12);
          }
        },
      ),
    );
  });
});

describe('import-26: named months and assumed orders', () => {
  const MONTH_NAMES = [
    'January',
    'February',
    'March',
    'April',
    'May',
    'June',
    'July',
    'August',
    'September',
    'October',
    'November',
    'December',
  ];
  /** A day the API takes: from 2000 to today */
  const inRange = day.filter(
    (d) => d.year >= 2000 && noon(d.year, d.month, d.day) <= NOW,
  );

  it('a month by name, day first or after, short or long, reads back to its day', () => {
    fc.assert(
      fc.property(
        inRange,
        fc.boolean(),
        fc.boolean(),
        fc.constantFrom<DateOrder>('dmy', 'mdy', 'iso', 'unknown'),
        (d, dayFirst, short, order) => {
          const long = MONTH_NAMES[d.month - 1]!;
          const name = short ? long.slice(0, 3) : long;
          const text = dayFirst
            ? `${d.day} ${name} ${d.year}`
            : `${name} ${d.day}, ${d.year}`;
          expect(parseDate(text, order, NOW)).toEqual({
            watchedAt: noon(d.year, d.month, d.day),
          });
        },
      ),
    );
  });

  it('without a known order, an ambiguous date is assumed: slashes month first, dots and dashes day first', () => {
    const ambiguous = inRange.filter(
      (d) =>
        d.day <= 12 && d.day !== d.month && noon(d.year, d.day, d.month) <= NOW,
    );
    fc.assert(
      fc.property(
        ambiguous,
        fc.constantFrom('/', '.', '-'),
        fc.constantFrom<DateOrder>('unknown', 'iso'),
        (d, sep, order) => {
          const text = `${d.month}${sep}${d.day}${sep}${d.year}`;
          // "5/3" is May 3rd; "5.3" is the 5th of March
          const expected =
            sep === '/'
              ? noon(d.year, d.month, d.day)
              : noon(d.year, d.day, d.month);
          expect(parseDate(text, order, NOW)).toEqual({
            isAssumed: true,
            watchedAt: expected,
          });
        },
      ),
    );
  });
});

describe('import-27: the date order is consistent', () => {
  /** A day in the API's range whose numeric form says its own order */
  const telling = day.filter(
    (d) =>
      d.year >= 2000 &&
      noon(d.year, d.month, d.day) <= NOW &&
      (d.day > 12 || d.day === d.month),
  );

  it('a part above 12, or equal parts, is never assumed and reads the same under unknown', () => {
    fc.assert(
      fc.property(
        telling,
        fc.constantFrom('/', '.', '-'),
        fc.boolean(),
        (d, sep, dayFirst) => {
          const text = dayFirst
            ? `${d.day}${sep}${d.month}${sep}${d.year}`
            : `${d.month}${sep}${d.day}${sep}${d.year}`;
          const known = parseDate(text, dayFirst ? 'dmy' : 'mdy', NOW);
          const unknown = parseDate(text, 'unknown', NOW);
          expect(unknown).toEqual(known);
          expect(unknown).toEqual({ watchedAt: noon(d.year, d.month, d.day) });
        },
      ),
    );
  });

  it('a file in one order is detected as that order or unknown, never the other', () => {
    fc.assert(
      fc.property(
        fc.array(day, { maxLength: 12, minLength: 1 }),
        fc.boolean(),
        fc.array(fc.constantFrom('', ' '), { maxLength: 3 }),
        (days, dayFirst, blanks) => {
          const values = [
            ...days.map((d) =>
              dayFirst
                ? `${d.day}/${d.month}/${d.year}`
                : `${d.month}/${d.day}/${d.year}`,
            ),
            ...blanks,
          ];
          expect([dayFirst ? 'dmy' : 'mdy', 'unknown']).toContain(
            detectDateOrder(values),
          );
        },
      ),
    );
  });

  it('conflicting evidence is unknown', () => {
    const dayFirst = day
      .filter((d) => d.day > 12)
      .map((d) => `${d.day}/${d.month}/${d.year}`);
    const monthFirst = day
      .filter((d) => d.day > 12)
      .map((d) => `${d.month}/${d.day}/${d.year}`);
    fc.assert(
      fc.property(
        fc.array(
          fc.oneof(
            dayFirst,
            monthFirst,
            day.map((d) => `${d.year}-${pad(d.month)}-${pad(d.day)}`),
          ),
        ),
        dayFirst,
        monthFirst,
        (rest, a, b) => {
          expect(detectDateOrder([a, ...rest, b])).toBe('unknown');
        },
      ),
    );
  });

  it('iso only when every non-empty value is year-first', () => {
    fc.assert(
      fc.property(
        fc.array(
          fc.oneof(
            day.map((d) => `${d.year}-${pad(d.month)}-${pad(d.day)}`),
            day.map((d) => `${d.month}/${d.day}/${d.year}`),
            fc.constantFrom('', 'soon', '1 Mar 2024'),
          ),
          { maxLength: 8 },
        ),
        (values) => {
          if (detectDateOrder(values) === 'iso') {
            for (const value of values) {
              if (value.trim() !== '') {
                expect(value).toMatch(/^\d{4}-/);
              }
            }
          }
        },
      ),
    );
  });
});
