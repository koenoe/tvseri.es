import type { CalendarShow, NoDateYetItem } from '@tvseri.es/schemas';
import { describe, expect, it } from 'vitest';

import { type Unworded, withCalendarWords } from './words';

const show = (seriesId: number, title: string): CalendarShow => ({
  onWatchlist: false,
  posterImage: `/p/${seriesId}.jpg`,
  provider: null,
  seriesId,
  slug: title.toLowerCase().replace(/ /g, '-'),
  title,
});

const episode = (number: number) => ({
  code: `S01E0${number}`,
  episode: number,
  kind: 'episode' as const,
  title: '',
});

const ticket = (
  seriesId: number,
  season: number,
  kind: 'episode' | 'season-finale' | 'season-premiere',
  episodes: ReadonlyArray<number>,
  extra = {},
) => ({
  episodes: episodes.map(episode),
  held: false,
  kind,
  release: 'weekly' as const,
  season,
  seriesId,
  ...extra,
});

const none = { listed: [], renewed: [] };

/** Thu Nov 19, 2026: premieres lead a day, then finales */
const DATA: Unworded = {
  days: [
    {
      date: '2026-11-20',
      daysToGo: 1,
      tickets: [ticket(1, 4, 'episode', [3])],
    },
    {
      date: '2026-11-25',
      daysToGo: 6,
      tickets: [ticket(1, 4, 'episode', [4, 5])],
    },
    {
      date: '2026-12-04',
      daysToGo: 15,
      tickets: [
        ticket(2, 3, 'season-premiere', [1]),
        ticket(3, 6, 'season-premiere', [1]),
        ticket(1, 4, 'episode', [5, 6]),
      ],
    },
    {
      date: '2026-12-15',
      daysToGo: 26,
      tickets: [ticket(4, 2, 'season-premiere', [1, 2, 3, 4, 5, 6])],
    },
  ],
  from: '2026-11-01',
  noDateYet: none,
  shows: [
    show(1, 'The Gilded Age'),
    show(2, 'Silo'),
    show(3, 'Slow Horses'),
    show(4, 'Shōgun'),
  ],
  to: '2027-10-31',
  today: '2026-11-19',
};

const daySummaries = (calendar: Unworded) =>
  withCalendarWords(calendar).days.map(({ date, summary }) => [date, summary]);

const monthSummary = (calendar: Unworded, month: string) =>
  withCalendarWords(calendar).months.find((entry) => entry.month === month)
    ?.summary;

describe('a day in words', () => {
  it('counts its shows, then episodes past one each, premieres and finales', () => {
    expect(daySummaries(DATA)).toEqual([
      ['2026-11-20', '1 series'],
      ['2026-11-25', '1 series · 2 episodes'],
      ['2026-12-04', '3 series · 4 episodes · 2 premieres'],
      ['2026-12-15', '1 series · 6 episodes · 1 premiere'],
    ]);
  });

  it('says all of a weekly season is out on its binge day, held or not', () => {
    // Tulsa King S4 waited for; Stick S2 not: both all out on their finale
    const allOut = (date: string) => ({ allOut: { count: 10, date } });
    const binge: Unworded = {
      ...DATA,
      days: [
        {
          date: '2026-12-11',
          daysToGo: 9,
          tickets: [
            ticket(5, 4, 'episode', [9], {
              ...allOut('2026-12-18'),
              held: true,
            }),
          ],
        },
        {
          date: '2026-12-18',
          daysToGo: 16,
          tickets: [ticket(5, 4, 'season-finale', [10], allOut('2026-12-18'))],
        },
        {
          date: '2026-12-22',
          daysToGo: 20,
          tickets: [ticket(6, 2, 'episode', [9], allOut('2026-12-29'))],
        },
        {
          date: '2026-12-29',
          daysToGo: 27,
          tickets: [ticket(6, 2, 'season-finale', [10], allOut('2026-12-29'))],
        },
      ],
      shows: [show(5, 'Tulsa King'), show(6, 'Stick')],
    };
    expect(daySummaries(binge)).toEqual([
      ['2026-12-11', '1 series'],
      ['2026-12-18', '1 series · 1 finale · all of Tulsa King S4 out'],
      ['2026-12-22', '1 series'],
      ['2026-12-29', '1 series · 1 finale · all of Stick S2 out'],
    ]);
  });
});

const renewed = (seriesId: number): NoDateYetItem => ({
  estimate: null,
  nextSeason: 2,
  posterImage: '',
  seriesId,
  slug: `show-${seriesId}`,
  state: 'renewed',
  title: `Show ${seriesId}`,
});

const noDateYet = {
  listed: [renewed(10)],
  renewed: [renewed(11), renewed(12)],
};

describe('a month in words', () => {
  it('covers every month of the window, with the shows still to come', () => {
    const { months } = withCalendarWords(DATA);
    expect(months.map(({ month }) => month)).toEqual([
      '2026-11',
      '2026-12',
      '2027-01',
      '2027-02',
      '2027-03',
      '2027-04',
      '2027-05',
      '2027-06',
      '2027-07',
      '2027-08',
      '2027-09',
      '2027-10',
    ]);
    expect(
      months
        .filter(({ shows }) => shows > 0)
        .map(({ month, shows }) => ({ month, shows })),
    ).toEqual([
      { month: '2026-11', shows: 1 },
      { month: '2026-12', shows: 4 },
    ]);
  });

  it('leaves this month’s days that have gone out of its counts', () => {
    const december = { ...DATA, today: '2026-12-05' };
    expect(monthSummary(december, '2026-12')).toBe(
      '6 episodes still to come this month · 1 series · 1 premiere',
    );
    expect(monthSummary(DATA, '2026-12')).toBe(
      '10 episodes this month · 4 series · 3 premieres',
    );
  });

  // on Nov 30 the month said "Nothing dated" above a grid of its dates
  it('says nothing is left, not nothing dated, once this month’s dates have gone', () => {
    const lateDecember = { ...DATA, today: '2026-12-20' };
    expect(monthSummary(lateDecember, '2026-12')).toBe(
      'Nothing left this month',
    );
    const january = { ...DATA, today: '2027-01-10' };
    expect(monthSummary(january, '2027-01')).toBe('Nothing dated this month');
  });
});

describe('the calendar in words', () => {
  const summary = (calendar: Unworded) => withCalendarWords(calendar).summary;

  it('counts the shows still to come this month and every show with no date yet', () => {
    expect(summary({ ...DATA, noDateYet })).toBe(
      '1 series this month · 3 no date yet',
    );
    expect(summary({ ...DATA, today: '2026-11-28' })).toBe(
      'Nothing this month',
    );
  });

  it('is nothing at all only with no dates and nothing waiting', () => {
    const empty = { ...DATA, days: [], shows: [] };
    expect(summary(empty)).toBe('Nothing yet');
    expect(summary({ ...empty, noDateYet })).toBe('3 no date yet');
  });
});
