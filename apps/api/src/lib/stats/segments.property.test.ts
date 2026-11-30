import type { ListItem } from '@tvseri.es/schemas';
import {
  addDaysUtc,
  dayKeyIn,
  isoWeekOf,
  mondayOfIsoWeek,
  zonedParts,
} from '@tvseri.es/utils';
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import { instant2025, SEED, segmentItems, statsZone } from './arbitraries';
import { localWeekIndex, localYear } from './days';
import {
  calculateDaily,
  calculateFinished,
  calculateNewOrBack,
  calculateShows,
  calculateWhen,
  type SegmentItem,
  spotlightItem,
} from './segments';

const RUNS = { numRuns: 200, seed: SEED } as const;

const sum = (values: ReadonlyArray<number>) =>
  values.reduce((total, value) => total + value, 0);

/** Items whose `watchedAt` no other item shares */
const unbulked = (items: ReadonlyArray<SegmentItem>) =>
  items.filter(
    (item) =>
      items.filter((other) => other.watchedAt === item.watchedAt).length === 1,
  );

/** 00:00:00.000 on the zone's clock: a date with no time of day */
const atMidnight = (watchedAt: number, zone: string) =>
  watchedAt % 1000 === 0 &&
  new Intl.DateTimeFormat('en-GB', {
    hour: '2-digit',
    hourCycle: 'h23',
    minute: '2-digit',
    second: '2-digit',
    timeZone: zone,
  }).format(watchedAt) === '00:00:00';

/** The ones When counts: unbulked, with a time of day */
const timed = (items: ReadonlyArray<SegmentItem>, zone: string) =>
  unbulked(items).filter((item) => !atMidnight(item.watchedAt, zone));

describe('calculateWhen', () => {
  it('counts every unbulked watch once in the hours, the weekdays and the episodes', () => {
    fc.assert(
      fc.property(segmentItems(), statsZone, (items, zone) => {
        const when = calculateWhen(items, zone);
        const counted = timed(items, zone).length;
        expect(when.episodes).toBe(counted);
        expect(sum(when.hours)).toBe(counted);
        expect(sum(when.weekdays)).toBe(counted);
        expect(when.episodes + when.bulkExcluded + when.timeUnknown).toBe(
          items.length,
        );
        expect(when.bulkExcluded).toBe(items.length - unbulked(items).length);
        const daytime = when.daytime ?? { weekday: 0, weekend: 0 };
        expect(daytime.weekday + daytime.weekend).toBeLessThanOrEqual(counted);
      }),
      RUNS,
    );
  });

  it('reads the hour, the weekday and daytime (06:00 to 18:00) on the local clock', () => {
    fc.assert(
      fc.property(segmentItems(), statsZone, (items, zone) => {
        const hours = Array<number>(24).fill(0);
        const weekdays = Array<number>(7).fill(0);
        const daytime = { weekday: 0, weekend: 0 };
        for (const item of timed(items, zone)) {
          const { hour, weekday } = zonedParts(item.watchedAt, zone);
          hours[hour]! += 1;
          weekdays[weekday]! += 1;
          if (hour >= 6 && hour < 18) {
            // Saturday and Sunday (Monday is 0)
            daytime[weekday >= 5 ? 'weekend' : 'weekday'] += 1;
          }
        }
        const when = calculateWhen(items, zone);
        expect(when.hours).toEqual(hours);
        expect(when.weekdays).toEqual(weekdays);
        expect(when.daytime).toEqual(daytime);
      }),
      RUNS,
    );
  });

  it('puts a watch before 05:00 local on the evening before, by the local clock', () => {
    fc.assert(
      fc.property(segmentItems(), statsZone, (items, zone) => {
        const nights = new Map<string, number>();
        for (const item of timed(items, zone)) {
          const day = dayKeyIn(item.watchedAt, zone);
          const evening =
            zonedParts(item.watchedAt, zone).hour < 5
              ? addDaysUtc(day, -1)
              : day;
          nights.set(evening, (nights.get(evening) ?? 0) + 1);
        }
        const expected = [...nights]
          .sort(([dateA, a], [dateB, b]) => b - a || dateA.localeCompare(dateB))
          .slice(0, 4)
          .map(([date, episodes]) => ({ date, episodes }));

        const when = calculateWhen(items, zone);
        const ranked = [when.biggestNight, ...when.otherNights]
          .filter((night) => night !== null)
          .map(({ date, episodes }) => ({ date, episodes }));
        expect(ranked).toEqual(expected);
      }),
      RUNS,
    );
  });

  it('keeps 05:30 BST on the day the clocks go forward on that day', () => {
    // 2025-03-30 04:30 UTC is 05:30 BST: past the night, so the 30th
    const when = calculateWhen(
      [
        {
          episodeNumber: 1,
          posterPath: '',
          runtime: 30,
          seasonNumber: 1,
          seriesId: 1,
          slug: 'show',
          title: 'Show',
          watchedAt: Date.parse('2025-03-30T04:30:00Z'),
        },
      ],
      'Europe/London',
    );
    expect(when.biggestNight?.date).toBe('2025-03-30');
  });
});

/** The year's watches: only those whose local day is in 2025, as the read returns */
const yearOf = (items: ReadonlyArray<SegmentItem>, zone: string) =>
  items.filter((item) => dayKeyIn(item.watchedAt, zone).startsWith('2025-'));

const countBy = <K>(values: ReadonlyArray<K>) => {
  const counts = new Map<K, number>();
  for (const value of values) {
    counts.set(value, (counts.get(value) ?? 0) + 1);
  }
  return counts;
};

/** The entry with the most, the smallest key on a tie */
const busiest = (counts: ReadonlyMap<string, number>) =>
  [...counts].sort(([a, x], [b, y]) => y - x || a.localeCompare(b))[0];

describe('calculateDaily', () => {
  it('counts every watch on its local day, with the busiest day and week', () => {
    fc.assert(
      fc.property(segmentItems(), statsZone, (all, zone) => {
        const items = yearOf(all, zone);
        const daily = calculateDaily(items, zone);
        const perDay = countBy(
          items.map((item) => dayKeyIn(item.watchedAt, zone)),
        );
        const dates = daily.days.map((day) => day.date);

        expect(sum(daily.days.map((day) => day.episodes))).toBe(items.length);
        expect(daily.activeDays).toBe(perDay.size);
        expect(dates).toEqual([...dates].sort());
        for (const date of dates) {
          expect(date).toMatch(/^2025-\d{2}-\d{2}$/);
          expect(new Date(`${date}T00:00:00Z`).toISOString()).toContain(date);
        }

        const day = busiest(perDay);
        expect(daily.busiestDay).toEqual(
          day ? { date: day[0], episodes: day[1] } : null,
        );

        const perWeek = new Map<string, number>();
        for (const [date, episodes] of perDay) {
          const monday = mondayOfIsoWeek(isoWeekOf(date));
          perWeek.set(monday, (perWeek.get(monday) ?? 0) + episodes);
        }
        const week = busiest(perWeek);
        expect(daily.busiestWeek).toEqual(
          week
            ? { episodes: week[1], from: week[0], to: addDaysUtc(week[0], 6) }
            : null,
        );
        if (daily.busiestWeek) {
          expect(
            new Date(`${daily.busiestWeek.from}T00:00:00Z`).getUTCDay(),
          ).toBe(1);
        }
      }),
      RUNS,
    );
  });
});

describe('calculateShows', () => {
  it('spreads each show’s episodes over 53 weeks, shows in the order first watched', () => {
    fc.assert(
      fc.property(segmentItems(), statsZone, (all, zone) => {
        const items = yearOf(all, zone);
        const { shows } = calculateShows(items, 2025, zone);
        const perSeries = countBy(items.map((item) => item.seriesId));

        expect(shows.map((show) => show.id).sort()).toEqual(
          [...perSeries.keys()].sort(),
        );
        for (const show of shows) {
          expect(show.weeks).toHaveLength(53);
          expect(sum(show.weeks)).toBe(show.episodes);
          expect(show.episodes).toBe(perSeries.get(show.id));
          // Each episode in the week of its local day
          const weeks = Array<number>(53).fill(0);
          for (const item of items.filter((i) => i.seriesId === show.id)) {
            weeks[localWeekIndex(item.watchedAt, zone, 2025)]! += 1;
          }
          expect(show.weeks).toEqual(weeks);
        }
        const firsts = shows.map((show) => show.firstWatchedAt);
        expect(firsts).toEqual([...firsts].sort((a, b) => a - b));
      }),
      RUNS,
    );
  });
});

describe('calculateNewOrBack', () => {
  // First-ever watches either side of a zone's New Year
  const firstWatches = fc.array(
    fc.tuple(fc.integer({ max: 5, min: 1 }), instant2025),
  );

  it('splits the year’s shows into new (first watched in the local year) and back', () => {
    fc.assert(
      fc.property(
        segmentItems(),
        firstWatches,
        statsZone,
        (items, firsts, zone) => {
          const firstWatch = new Map(firsts);
          const split = calculateNewOrBack(items, firstWatch, 2025, zone);
          const newIds = split.new.map((show) => show.id);
          const backIds = split.back.map((show) => show.id);
          const ids = [...new Set(items.map((item) => item.seriesId))];

          expect([...newIds, ...backIds].sort()).toEqual(ids.sort());
          for (const id of ids) {
            const first =
              firstWatch.get(id) ??
              Math.min(
                ...items
                  .filter((item) => item.seriesId === id)
                  .map((item) => item.watchedAt),
              );
            // New when the first watch's local day is in 2025 or later
            expect(newIds.includes(id)).toBe(
              dayKeyIn(first, zone) >= '2025-01-01',
            );
          }
        },
      ),
      RUNS,
    );
  });

  it('starts the year at local midnight on 1 January', () => {
    fc.assert(
      fc.property(statsZone, (zone) => {
        expect(dayKeyIn(localYear(2025, zone).startDate.getTime(), zone)).toBe(
          '2025-01-01',
        );
      }),
      RUNS,
    );
  });
});

describe('calculateFinished', () => {
  const finishedLists = fc.uniqueArray(
    fc.record({ createdAt: instant2025, id: fc.integer({ max: 8, min: 1 }) }),
    { selector: (show) => show.id },
  );

  it('lists only the finished shows with a watch in the year, newest first', () => {
    fc.assert(
      fc.property(segmentItems(), finishedLists, (items, finished) => {
        const result = calculateFinished(
          items,
          finished.map(
            (show) =>
              ({
                ...show,
                slug: `s${show.id}`,
                title: `S${show.id}`,
              }) as ListItem,
          ),
        );
        const watched = new Set(items.map((item) => item.seriesId));

        expect(result.shows.map((show) => show.id).sort()).toEqual(
          finished
            .map((show) => show.id)
            .filter((id) => watched.has(id))
            .sort(),
        );
        expect(result.count).toBe(result.shows.length);
        const dates = result.shows.map((show) => show.finishedAt);
        expect(dates).toEqual([...dates].sort((a, b) => b - a));
      }),
      RUNS,
    );
  });
});

describe('spotlightItem', () => {
  /** Watches with ties: a few times, several episodes at each */
  const spotted = fc.array(
    fc.record({
      episodeNumber: fc.integer({ max: 10, min: 1 }),
      seasonNumber: fc.integer({ max: 3, min: 1 }),
      watchedAt: fc.integer({ max: 4, min: 1 }),
    }),
    { minLength: 1 },
  );

  const byWatchThenEpisode = (
    a: Readonly<{
      watchedAt: number;
      seasonNumber: number;
      episodeNumber: number;
    }>,
    b: Readonly<{
      watchedAt: number;
      seasonNumber: number;
      episodeNumber: number;
    }>,
  ) =>
    a.watchedAt - b.watchedAt ||
    a.seasonNumber - b.seasonNumber ||
    a.episodeNumber - b.episodeNumber;

  it('is the first and the last by time, then season and episode, in any order', () => {
    fc.assert(
      fc.property(
        spotted.chain((items) =>
          fc.tuple(
            fc.constant(items),
            fc.shuffledSubarray(items, { minLength: items.length }),
          ),
        ),
        ([items, shuffled]) => {
          const sorted = [...items].sort(byWatchThenEpisode);
          for (const input of [items, shuffled]) {
            expect(
              byWatchThenEpisode(spotlightItem(input, 'first')!, sorted[0]!),
            ).toBe(0);
            expect(
              byWatchThenEpisode(spotlightItem(input, 'last')!, sorted.at(-1)!),
            ).toBe(0);
          }
        },
      ),
      RUNS,
    );
  });
});
