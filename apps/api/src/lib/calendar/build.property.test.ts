import { episodeCode } from '@tvseri.es/schemas';
import { addDaysUtc, daysBetweenUtc } from '@tvseri.es/utils';
import { facts } from '@tvseri.es/utils/overviewFixtures';
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import type { SeasonEpisode } from '@/lib/seasonEpisodes';

import { buildDays, type CalendarWindow, type ShowSeasons } from './build';

fc.configureGlobal({ numRuns: 300, seed: 20261130 });

const WINDOW: CalendarWindow = {
  from: '2026-12-01',
  to: '2026-12-31',
  today: '2026-12-05',
};

/** A day around the window, its edges included, or none */
const dateArb = fc.oneof(
  fc
    .integer({ max: 34, min: -3 })
    .map((offset) => addDaysUtc('2026-12-01', offset)),
  fc.constant(''),
);

/** Shows with seasons (specials too) whose episodes air on any days, drops included */
const showsArb = fc.uniqueArray(
  fc.record({
    id: fc.integer({ max: 50, min: 1 }),
    seasons: fc.uniqueArray(
      fc.record({
        dates: fc.array(dateArb, { maxLength: 6 }),
        seasonNumber: fc.integer({ max: 3, min: 0 }),
      }),
      { maxLength: 3, selector: (season) => season.seasonNumber },
    ),
    title: fc.constantFrom('Andor', 'Bear', 'andor', 'Élite'),
  }),
  { maxLength: 5, selector: (show) => show.id },
);

type Shows = typeof showsArb extends fc.Arbitrary<infer T> ? T : never;

const read = (list: Shows) =>
  list.map(
    (show): ShowSeasons => ({
      bingeDays: new Map(),
      facts: facts({
        id: show.id,
        seasons: show.seasons.map((season) => ({
          airDate: '2020-01-01',
          episodeCount: season.dates.length,
          seasonNumber: season.seasonNumber,
        })),
        title: show.title,
      }),
      seasons: new Map(
        show.seasons.map((season) => [
          season.seasonNumber,
          season.dates.map(
            (airDate, index): SeasonEpisode => ({
              airDate,
              episodeNumber: index + 1,
              title: '',
            }),
          ),
        ]),
      ),
    }),
  );

describe('the calendar’s days (calendar-1)', () => {
  it('holds every episode dated in the window once, on its air day, in one ticket per show, season and day, in any order of the shows', () => {
    fc.assert(
      fc.property(
        showsArb.chain((list) =>
          fc.tuple(
            fc.constant(list),
            fc.shuffledSubarray(list, {
              maxLength: list.length,
              minLength: list.length,
            }),
          ),
        ),
        ([list, shuffled]) => {
          const days = buildDays(read(list), WINDOW, new Map());
          const placed = days.flatMap((day) =>
            day.tickets.flatMap((ticket) =>
              ticket.episodes.map(
                (episode) => `${ticket.seriesId}:${episode.code}@${day.date}`,
              ),
            ),
          );
          const expected = list.flatMap((show) =>
            show.seasons.flatMap((season) =>
              season.dates.flatMap((date, index) =>
                date && date >= WINDOW.from && date <= WINDOW.to
                  ? [
                      `${show.id}:${episodeCode({ episodeNumber: index + 1, seasonNumber: season.seasonNumber })}@${date}`,
                    ]
                  : [],
              ),
            ),
          );
          expect([...placed].sort()).toEqual([...expected].sort());
          expect(days.map((day) => day.date)).toEqual(
            [...new Set(days.map((day) => day.date))].sort(),
          );
          for (const day of days) {
            expect(day.daysToGo).toBe(daysBetweenUtc(WINDOW.today, day.date));
            const keys = day.tickets.map(
              (ticket) => `${ticket.seriesId}:${ticket.season}`,
            );
            expect(new Set(keys).size).toBe(keys.length);
          }
          expect(buildDays(read(shuffled), WINDOW, new Map())).toEqual(days);
        },
      ),
    );
  });
});
