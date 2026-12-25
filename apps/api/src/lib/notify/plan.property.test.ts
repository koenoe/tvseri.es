import { addDaysUtc, DAY_MS } from '@tvseri.es/utils';
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import { type Following, HBO, live, NETFLIX, watchedOn } from './testMember';

const FROM = '2026-12-01T12:00:00Z';
const TO = '2027-01-05T12:00:00Z';
const START = Date.parse(FROM);

/** A season that starts within a month of the first day, with any rhythm */
const season = fc
  .record({
    count: fc.integer({ max: 8, min: 1 }),
    every: fc.constantFrom(0, 1, 7),
    start: fc.integer({ max: 28, min: -40 }),
  })
  .map(({ count, every, start }) =>
    Array.from({ length: count }, (_, index) =>
      addDaysUtc('2026-12-01', start + index * every),
    ),
  );

const following = (id: number): fc.Arbitrary<Following> =>
  fc
    .record({
      days: season,
      ended: fc.boolean(),
      networks: fc.constantFrom(NETFLIX, HBO),
      seen: fc.double({ max: 1, min: 0, noNaN: true }),
      source: fc.constantFrom('here' as const, 'netflix-sync' as const),
      wait: fc.boolean(),
      watchedAfter: fc.integer({ max: 40, min: 0 }),
    })
    .map(({ days, ended, networks, seen, source, wait, watchedAfter }) => ({
      prefs: wait ? { waitSeason: { at: 0, season: 1, until: null } } : {},
      series: { ended, id, networks, seasons: [days], title: `Series ${id}` },
      watched: days
        .slice(0, Math.round(seen * days.length))
        .flatMap((day, index) =>
          watchedOn(
            1,
            [index + 1],
            Math.max(Date.parse(day), START - 10 * DAY_MS) +
              watchedAfter * 3_600_000,
            source,
          ),
        ),
    }));

const member = fc.tuple(following(1), following(2), following(3), following(4));
const zone = fc.constantFrom(
  'Europe/London',
  'America/Los_Angeles',
  'Pacific/Auckland',
  'Asia/Kolkata',
);

describe('whatever a member follows', () => {
  it('never says two things about series on one of their days', () => {
    fc.assert(
      fc.property(member, zone, (shows, timeZone) => {
        const days = live(shows, { from: FROM, to: TO, zone: timeZone })
          .filter(({ thread }) => thread === 'series')
          .map(({ day }) => day);
        expect(days).toEqual([...new Set(days)]);
      }),
    );
  });

  it('never says a series is finished because its first sync came in', () => {
    fc.assert(
      fc.property(member, zone, (shows, timeZone) => {
        const sent = live(shows, {
          from: FROM,
          linkedAt: new Map([['netflix-sync', Date.parse(TO)]]),
          to: TO,
          zone: timeZone,
        });
        expect(sent.filter(({ title }) => /finished/.test(title))).toEqual([]);
      }),
    );
  });

  it('says nothing of a kind they stopped', () => {
    fc.assert(
      fc.property(member, zone, (shows, timeZone) => {
        const sent = live(shows, {
          from: FROM,
          off: ['episodes', 'finished', 'seasons'],
          to: TO,
          zone: timeZone,
        });
        expect(sent).toEqual([]);
      }),
    );
  });
});
