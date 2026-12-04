import type { CalendarDay, SeriesFacts } from '@tvseri.es/schemas';
import type { BingeDay } from '@tvseri.es/utils';
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import type { SeasonEpisode } from '@/lib/seasonEpisodes';

import { buildDays, type CalendarWindow, type ShowSeasons } from './build';

type Built = Omit<CalendarDay, 'summary'>;

const WINDOW: CalendarWindow = {
  from: '2026-12-01',
  to: '2027-11-30',
  today: '2026-12-02',
};

const factsOf = (
  id: number,
  title: string,
  seasons: ReadonlyArray<readonly [number, number]>,
): SeriesFacts => ({
  backdropPath: null,
  episodeRuntime: null,
  firstAirDate: '2020-01-01',
  genreIds: [],
  id,
  imdbId: null,
  lastAirDate: '',
  lastEpisodeToAir: null,
  networks: [],
  nextEpisodeToAir: null,
  numberOfEpisodes: 0,
  originalLanguage: 'en',
  originCountries: [],
  popularity: 0,
  posterPath: null,
  seasons: seasons.map(([seasonNumber, episodeCount]) => ({
    airDate: '2020-01-01',
    episodeCount,
    seasonNumber,
  })),
  slug: title.toLowerCase(),
  status: 'Returning Series',
  title,
  totalRuntime: null,
  type: null,
  voteAverage: 0,
  voteCount: 0,
});

const showOf = (
  facts: SeriesFacts,
  season: number,
  episodes: ReadonlyArray<SeasonEpisode>,
  binge: BingeDay | null = null,
): ShowSeasons => ({
  bingeDays: new Map([[season, binge]]),
  facts,
  seasons: new Map([[season, episodes]]),
});

const ep = (
  episodeNumber: number,
  airDate: string,
  episodeType?: SeasonEpisode['episodeType'],
): SeasonEpisode => ({
  airDate,
  episodeNumber,
  title: '',
  ...(episodeType && { episodeType }),
});

/** What a day says of its tickets: show, season and whether it is held */
const sequence = (day: Built | undefined) =>
  day?.tickets.map((ticket) =>
    ticket.held
      ? `${ticket.seriesId}/S${ticket.season} held`
      : `${ticket.seriesId}/S${ticket.season}`,
  );

const dayOf = (days: ReadonlyArray<Built>, date: string) =>
  days.find((day) => day.date === date);

describe('a season the owner waits for in full', () => {
  // Tulsa King S4 held: E08 Fri Dec 4 beside Silo's premiere, E09 Dec 11
  // alone, all ten out Fri Dec 18 with the finale
  const tulsa = showOf(
    factsOf(5, 'Tulsa King', [[4, 10]]),
    4,
    [ep(8, '2026-12-04'), ep(9, '2026-12-11'), ep(10, '2026-12-18', 'finale')],
    { count: 10, date: '2026-12-18' },
  );
  const silo = showOf(factsOf(2, 'Silo', [[3, 10]]), 3, [ep(1, '2026-12-04')]);
  const days = buildDays([tulsa, silo], WINDOW, new Map([[5, 4]]));

  it('holds its drip, behind any show that isn’t held', () => {
    expect(sequence(dayOf(days, '2026-12-04'))).toEqual(['2/S3', '5/S4 held']);
    expect(sequence(dayOf(days, '2026-12-11'))).toEqual(['5/S4 held']);
  });

  it('does not hold the day all of it is out', () => {
    expect(sequence(dayOf(days, '2026-12-18'))).toEqual(['5/S4']);
  });

  it('holds nothing for a member who waits for nothing', () => {
    const plain = buildDays([tulsa, silo], WINDOW, new Map());
    expect(plain.flatMap(sequence)).toEqual(['2/S3', '5/S4', '5/S4', '5/S4']);
  });
});

describe('held tickets last', () => {
  // Andor S2 waited for: its premiere goes behind Bosch's plain episode, and
  // on its binge day it is in colour among the others. Cobra Kai S3 waited
  // for, a stand-in without a binge day: behind Bosch's finale.
  const andor = showOf(
    factsOf(1, 'Andor', [[2, 8]]),
    2,
    [ep(1, '2027-01-08'), ep(2, '2027-01-15')],
    { count: 8, date: '2027-01-15' },
  );
  const bosch = showOf(factsOf(2, 'Bosch', [[5, 8]]), 5, [
    ep(4, '2027-01-08'),
    ep(8, '2027-01-15'),
  ]);
  const cobra = showOf(factsOf(3, 'Cobra Kai', [[3, 10]]), 3, [
    ep(2, '2027-01-15'),
  ]);
  const days = buildDays(
    [andor, bosch, cobra],
    WINDOW,
    new Map([
      [1, 2],
      [3, 3],
    ]),
  );

  it('puts a held premiere behind a plain episode', () => {
    expect(sequence(dayOf(days, '2027-01-08'))).toEqual(['2/S5', '1/S2 held']);
  });

  it('keeps premieres, finales, then the rest by title among those not held', () => {
    expect(sequence(dayOf(days, '2027-01-15'))).toEqual([
      '2/S5',
      '1/S2',
      '3/S3 held',
    ]);
  });
});

const RANK = { episode: 2, 'season-finale': 1, 'season-premiere': 0 };

/** The order before the API said what is held: by kind, then title */
const byKindThenTitle =
  (titles: ReadonlyMap<number, string>) =>
  (a: CalendarDay['tickets'][number], b: CalendarDay['tickets'][number]) =>
    RANK[a.kind] - RANK[b.kind] ||
    (titles.get(a.seriesId) ?? '').localeCompare(
      titles.get(b.seriesId) ?? '',
    ) ||
    a.seriesId - b.seriesId ||
    a.season - b.season;

const DATES = ['2026-12-04', '2026-12-11', '2026-12-18'];

/** Shows of one or two seasons, their episodes on a few shared days */
const shows = fc
  .uniqueArray(
    fc.record({
      binge: fc.option(fc.constantFrom(...DATES), { nil: null }),
      episodes: fc.array(
        fc.record({
          date: fc.constantFrom(...DATES),
          finale: fc.boolean(),
          number: fc.integer({ max: 6, min: 1 }),
        }),
        { maxLength: 6, minLength: 1 },
      ),
      id: fc.integer({ max: 8, min: 1 }),
      season: fc.integer({ max: 3, min: 1 }),
      title: fc.constantFrom('Andor', 'Bosch', 'Cobra Kai', 'Dark'),
      waits: fc.boolean(),
    }),
    { maxLength: 6, minLength: 1, selector: (show) => show.id },
  )
  .map((list) =>
    list.map((show) => ({
      ...show,
      episodes: [
        ...new Map(show.episodes.map((e) => [e.number, e])).values(),
      ].sort((a, b) => a.number - b.number),
    })),
  );

describe('the order a day’s tickets come in', () => {
  it('is the order by kind and title, with the held tickets moved behind the rest', () => {
    fc.assert(
      fc.property(shows, (list) => {
        const read = list.map((show) =>
          showOf(
            factsOf(show.id, show.title, [[show.season, 6]]),
            show.season,
            show.episodes.map((e) =>
              ep(e.number, e.date, e.finale ? 'finale' : undefined),
            ),
            show.binge ? { count: 6, date: show.binge } : null,
          ),
        );
        const waits = new Map(
          list
            .filter((show) => show.waits)
            .map((show) => [show.id, show.season]),
        );
        const titles = new Map(list.map((show) => [show.id, show.title]));
        for (const day of buildDays(read, WINDOW, waits)) {
          const isHeld = (ticket: CalendarDay['tickets'][number]) =>
            waits.get(ticket.seriesId) === ticket.season &&
            ticket.allOut?.date !== day.date;
          const before = [...day.tickets].sort(byKindThenTitle(titles));
          expect(day.tickets.map((ticket) => ticket.held)).toEqual(
            day.tickets.map(isHeld),
          );
          expect(day.tickets).toEqual([
            ...before.filter((ticket) => !isHeld(ticket)),
            ...before.filter(isHeld),
          ]);
        }
      }),
      { numRuns: 300, seed: 20261204 },
    );
  });
});
