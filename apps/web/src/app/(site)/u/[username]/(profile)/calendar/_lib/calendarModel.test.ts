import type { CalendarShow, NoDateYetItem } from '@tvseri.es/schemas';
import { type Unworded, withCalendarWords } from '@tvseri.es/utils';
import { describe, expect, it } from 'vitest';

import {
  buildCalendar,
  type CalendarModel,
  calendarCounts,
  datedMonths,
  dayLabel,
  daySummary,
  monthHasHeld,
  monthSummary,
  pickDay,
  todayName,
} from './calendarModel';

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

/** The answer as the API puts it in words (`withCalendarWords`) */
const answer = (calendar: Omit<Unworded, 'noDateYet'>) =>
  withCalendarWords({ ...calendar, noDateYet: { listed: [], renewed: [] } });

/** As the API answers: Thu Nov 19, 2026; premieres lead a day, then finales */
const DATA = answer({
  days: [
    {
      date: '2026-11-20',
      daysToGo: 1,
      tickets: [
        {
          episodes: [episode(3)],
          held: false,
          kind: 'episode',
          release: 'weekly',
          season: 4,
          seriesId: 1,
        },
      ],
    },
    {
      date: '2026-11-25',
      daysToGo: 6,
      tickets: [
        {
          episodes: [episode(4), episode(5)],
          held: false,
          kind: 'episode',
          release: 'weekly',
          season: 4,
          seriesId: 1,
        },
      ],
    },
    {
      date: '2026-12-04',
      daysToGo: 15,
      tickets: [
        {
          episodes: [episode(1)],
          held: false,
          kind: 'season-premiere',
          release: 'weekly',
          season: 3,
          seriesId: 2,
        },
        {
          episodes: [episode(1)],
          held: false,
          kind: 'season-premiere',
          release: 'weekly',
          season: 6,
          seriesId: 3,
        },
        {
          episodes: [episode(5), episode(6)],
          held: false,
          kind: 'episode',
          release: 'weekly',
          season: 4,
          seriesId: 1,
        },
      ],
    },
    {
      date: '2026-12-15',
      daysToGo: 26,
      tickets: [
        {
          episodes: [1, 2, 3, 4, 5, 6].map(episode),
          held: false,
          kind: 'season-premiere',
          release: 'full-season',
          season: 2,
          seriesId: 4,
        },
      ],
    },
  ],
  from: '2026-11-01',
  shows: [
    show(1, 'The Gilded Age'),
    show(2, 'Silo'),
    show(3, 'Slow Horses'),
    show(4, 'Shōgun'),
  ],
  to: '2027-10-31',
  today: '2026-11-19',
});

describe('the calendar grid', () => {
  const calendar = buildCalendar(DATA);

  it('puts the lead show on top of a busy day, the next two behind it, and counts every episode', () => {
    const day = calendar.days.get('2026-12-04');
    expect(day?.lead.title).toBe('Silo');
    expect(day?.mark).toBe('premiere');
    expect(day?.behind).toEqual(['/p/3.jpg', '/p/1.jpg']);
    expect(day?.episodes).toBe(4);
  });

  it('stacks nothing behind one show, however many of its episodes air: ×N says it', () => {
    const binge = calendar.days.get('2026-12-15');
    expect(binge?.behind).toEqual([]);
    expect(binge?.episodes).toBe(6);
    const double = calendar.days.get('2026-11-25');
    expect(double?.behind).toEqual([]);
    expect(double?.episodes).toBe(2);
  });

  it('gives each show of a day one mark, in the API order: its premiere, finale or a plain episode', () => {
    expect(calendar.days.get('2026-12-04')?.marks).toEqual([
      'premiere',
      'premiere',
      null,
    ]);
    expect(calendar.days.get('2026-12-15')?.marks).toEqual(['premiere']);
    expect(calendar.days.get('2026-11-25')?.marks).toEqual([null]);
  });

  it('opens a day of the next month there, once the grid has slid over', () => {
    expect(pickDay(calendar, '2026-11', '2026-12-04')).toEqual({
      day: '2026-12-04',
      month: '2026-12',
      slide: true,
    });
    expect(pickDay(calendar, '2026-11', '2026-11-20')).toEqual({
      day: '2026-11-20',
      month: '2026-11',
      slide: false,
    });
  });

  it('leaves a day with nothing on it closed', () => {
    expect(pickDay(calendar, '2026-11', '2026-11-21')).toBeNull();
  });
});

// Tulsa King S4 held: E08 Fri Dec 4 behind Silo's premiere, E09 Dec 11
// alone, all ten out Fri Dec 18 (every ticket of the season names that day)
const tulsa: CalendarShow = {
  ...show(5, 'Tulsa King'),
  waiting: { season: 4 },
};
const held = (number: number, extra = {}) => ({
  allOut: { count: 10, date: '2026-12-18' },
  episodes: [episode(number)],
  held: true,
  kind: 'episode' as const,
  release: 'weekly' as const,
  season: 4,
  seriesId: 5,
  ...extra,
});
const WAITING = answer({
  days: [
    {
      date: '2026-12-04',
      daysToGo: 2,
      tickets: [DATA.days[2]!.tickets[0]!, held(8)],
    },
    { date: '2026-12-11', daysToGo: 9, tickets: [held(9)] },
    {
      date: '2026-12-18',
      daysToGo: 16,
      tickets: [held(10, { held: false, kind: 'season-finale' })],
    },
  ],
  from: '2026-12-01',
  shows: [show(2, 'Silo'), tulsa],
  to: '2027-11-30',
  today: '2026-12-02',
});

describe('a season the owner waits for in full', () => {
  const calendar = buildCalendar(WAITING);

  it('draws its drip held, behind any show that isn’t, without a mark', () => {
    const busy = calendar.days.get('2026-12-04');
    expect(busy?.lead.title).toBe('Silo');
    expect(busy?.leadHeld).toBe(false);
    expect(busy?.behindHeld).toEqual([true]);
    expect(busy?.marks).toEqual(['premiere', 'held']);
    const alone = calendar.days.get('2026-12-11');
    expect(alone?.leadHeld).toBe(true);
    expect(alone?.mark).toBeNull();
    expect(alone?.marks).toEqual(['held']);
  });

  it('draws the binge day in colour with the finale ring', () => {
    const binge = calendar.days.get('2026-12-18');
    expect(binge?.leadHeld).toBe(false);
    expect(binge?.mark).toBe('finale');
    expect(binge?.tickets[0]?.held).toBe(false);
  });

  it('the binge day’s header says all of it is out', () => {
    const binge = calendar.days.get('2026-12-18');
    expect(binge && daySummary(binge)).toBe(
      '1 series · 1 finale · all of Tulsa King S4 out',
    );
  });

  it('says so in the day’s name: grey is never alone', () => {
    expect(dayLabel(calendar, '2026-12-11', null)).toBe(
      'Friday December 11, 1 series: Tulsa King, waiting for the full season',
    );
  });

  it('puts the legend’s Waiting item only in a month that has held episodes', () => {
    expect(monthHasHeld(calendar, '2026-12')).toBe(true);
    expect(monthHasHeld(buildCalendar(DATA), '2026-12')).toBe(false);
  });
});

describe('a weekly season nobody waits for', () => {
  // Stick S2, not held: its finale Tue Dec 29 is the day all ten are out
  const stick = (number: number, kind: 'episode' | 'season-finale') => ({
    allOut: { count: 10, date: '2026-12-29' },
    episodes: [episode(number)],
    held: false,
    kind,
    release: 'weekly' as const,
    season: 2,
    seriesId: 6,
  });
  const calendar = buildCalendar(
    answer({
      days: [
        { date: '2026-12-22', daysToGo: 20, tickets: [stick(9, 'episode')] },
        {
          date: '2026-12-29',
          daysToGo: 27,
          tickets: [stick(10, 'season-finale')],
        },
      ],
      from: '2026-12-01',
      shows: [show(6, 'Stick')],
      to: '2027-11-30',
      today: '2026-12-02',
    }),
  );

  it('keeps its colour; the finale day’s header says all of it is out', () => {
    expect(calendar.days.get('2026-12-22')?.leadHeld).toBe(false);
    const finale = calendar.days.get('2026-12-29');
    expect(finale?.mark).toBe('finale');
    expect(finale && daySummary(finale)).toBe(
      '1 series · 1 finale · all of Stick S2 out',
    );
    const before = calendar.days.get('2026-12-22');
    expect(before && daySummary(before)).toBe('1 series');
  });
});

describe('the calendar in words', () => {
  const calendar = buildCalendar(DATA);

  it('names a day, with what airs', () => {
    expect(dayLabel(calendar, '2026-11-20', null)).toBe(
      'Friday November 20, 1 series: The Gilded Age',
    );
    expect(dayLabel(calendar, '2026-11-21', null)).toBe(
      'Saturday November 21, nothing airs',
    );
    expect(dayLabel(calendar, '2026-12-15', '2026-12')).toBe(
      'Tuesday December 15, 1 series · 6 episodes · 1 premiere: Shōgun (opens December)',
    );
  });

  it('names Today by its date', () => {
    expect(todayName(calendar)).toBe('Today, Thursday November 19');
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

describe('the calendar in numbers', () => {
  const noDateYet = {
    listed: [renewed(10)],
    renewed: [renewed(11), renewed(12)],
  };
  const none = { listed: [], renewed: [] };

  it('counts the shows still to come this month and every show with no date yet', () => {
    expect(calendarCounts(DATA, noDateYet)).toEqual({
      noDate: 3,
      nothing: false,
      showsThisMonth: 1,
    });
  });

  it('leaves this month’s days that have gone out of its counts', () => {
    const december = { ...DATA, today: '2026-12-05' };
    expect(calendarCounts(december, none).showsThisMonth).toBe(1);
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

  it('is nothing at all only with no dates and nothing waiting', () => {
    const empty = { ...DATA, days: [], shows: [] };
    expect(calendarCounts(empty, none).nothing).toBe(true);
    expect(calendarCounts(empty, noDateYet).nothing).toBe(false);
    expect(calendarCounts(DATA, none).nothing).toBe(false);
  });

  it('lists the months with something still to come, and their shows', () => {
    expect(datedMonths(DATA)).toEqual([
      { month: '2026-11', shows: 1 },
      { month: '2026-12', shows: 4 },
    ]);
  });
});

/** What a viewer sees of each day: its shows in order (grey ones marked), the stack and the dots */
const seen = (calendar: CalendarModel) =>
  calendar.dated.map((iso) => {
    const day = calendar.days.get(iso);
    return {
      behind: day?.behind,
      behindHeld: day?.behindHeld,
      date: iso,
      label: dayLabel(calendar, iso, null),
      lead: day?.lead.title,
      leadHeld: day?.leadHeld,
      mark: day?.mark,
      marks: day?.marks,
      summary: day && daySummary(day),
      tickets: day?.tickets.map(({ held, show, ticket }) =>
        held
          ? `${show.title} S${ticket.season} held`
          : `${show.title} S${ticket.season}`,
      ),
    };
  });

/**
 * A held premiere behind a plain episode; a held stand-in (no all-out
 * day) behind a finale; the binge day in colour. As the API answers
 * (`buildDays`): the held tickets last.
 */
const MIXED = answer({
  days: [
    {
      date: '2027-01-08',
      daysToGo: 3,
      tickets: [
        {
          episodes: [episode(4)],
          held: false,
          kind: 'episode',
          release: 'weekly',
          season: 5,
          seriesId: 2,
        },
        {
          episodes: [episode(1)],
          held: true,
          kind: 'season-premiere',
          release: 'weekly',
          season: 2,
          seriesId: 1,
        },
      ],
    },
    {
      date: '2027-01-15',
      daysToGo: 10,
      tickets: [
        {
          episodes: [episode(8)],
          held: false,
          kind: 'season-finale',
          release: 'weekly',
          season: 5,
          seriesId: 2,
        },
        {
          allOut: { count: 2, date: '2027-01-15' },
          episodes: [episode(2)],
          held: false,
          kind: 'episode',
          release: 'weekly',
          season: 2,
          seriesId: 1,
        },
        {
          episodes: [episode(2)],
          held: true,
          kind: 'episode',
          release: null,
          season: 3,
          seriesId: 3,
        },
      ],
    },
  ],
  from: '2027-01-01',
  shows: [
    { ...show(1, 'Andor'), waiting: { season: 2 } },
    show(2, 'Bosch'),
    { ...show(3, 'Cobra Kai'), waiting: { season: 3 } },
  ],
  to: '2027-12-31',
  today: '2027-01-05',
});

describe('the days a viewer sees', () => {
  it('draws the API’s days in its order', () => {
    expect(seen(buildCalendar(DATA))).toEqual([
      {
        behind: [],
        behindHeld: [],
        date: '2026-11-20',
        label: 'Friday November 20, 1 series: The Gilded Age',
        lead: 'The Gilded Age',
        leadHeld: false,
        mark: null,
        marks: [null],
        summary: '1 series',
        tickets: ['The Gilded Age S4'],
      },
      {
        behind: [],
        behindHeld: [],
        date: '2026-11-25',
        label: 'Wednesday November 25, 1 series · 2 episodes: The Gilded Age',
        lead: 'The Gilded Age',
        leadHeld: false,
        mark: null,
        marks: [null],
        summary: '1 series · 2 episodes',
        tickets: ['The Gilded Age S4'],
      },
      {
        behind: ['/p/3.jpg', '/p/1.jpg'],
        behindHeld: [false, false],
        date: '2026-12-04',
        label:
          'Friday December 4, 3 series · 4 episodes · 2 premieres: Silo, Slow Horses, The Gilded Age',
        lead: 'Silo',
        leadHeld: false,
        mark: 'premiere',
        marks: ['premiere', 'premiere', null],
        summary: '3 series · 4 episodes · 2 premieres',
        tickets: ['Silo S3', 'Slow Horses S6', 'The Gilded Age S4'],
      },
      {
        behind: [],
        behindHeld: [],
        date: '2026-12-15',
        label:
          'Tuesday December 15, 1 series · 6 episodes · 1 premiere: Shōgun',
        lead: 'Shōgun',
        leadHeld: false,
        mark: 'premiere',
        marks: ['premiere'],
        summary: '1 series · 6 episodes · 1 premiere',
        tickets: ['Shōgun S2'],
      },
    ]);
  });

  it('puts the held drip behind the shows that aren’t held', () => {
    expect(seen(buildCalendar(WAITING))).toEqual([
      {
        behind: ['/p/5.jpg'],
        behindHeld: [true],
        date: '2026-12-04',
        label:
          'Friday December 4, 2 series · 1 premiere: Silo, Tulsa King, waiting for the full season',
        lead: 'Silo',
        leadHeld: false,
        mark: 'premiere',
        marks: ['premiere', 'held'],
        summary: '2 series · 1 premiere',
        tickets: ['Silo S3', 'Tulsa King S4 held'],
      },
      {
        behind: [],
        behindHeld: [],
        date: '2026-12-11',
        label:
          'Friday December 11, 1 series: Tulsa King, waiting for the full season',
        lead: 'Tulsa King',
        leadHeld: true,
        mark: null,
        marks: ['held'],
        summary: '1 series',
        tickets: ['Tulsa King S4 held'],
      },
      {
        behind: [],
        behindHeld: [],
        date: '2026-12-18',
        label:
          'Friday December 18, 1 series · 1 finale · all of Tulsa King S4 out: Tulsa King',
        lead: 'Tulsa King',
        leadHeld: false,
        mark: 'finale',
        marks: ['finale'],
        summary: '1 series · 1 finale · all of Tulsa King S4 out',
        tickets: ['Tulsa King S4'],
      },
    ]);
  });

  it('puts a held premiere behind a plain episode, and a held stand-in behind a finale', () => {
    expect(seen(buildCalendar(MIXED))).toEqual([
      {
        behind: ['/p/1.jpg'],
        behindHeld: [true],
        date: '2027-01-08',
        label:
          'Friday January 8, 2 series · 1 premiere: Bosch, Andor, waiting for the full season',
        lead: 'Bosch',
        leadHeld: false,
        mark: null,
        marks: [null, 'held'],
        summary: '2 series · 1 premiere',
        tickets: ['Bosch S5', 'Andor S2 held'],
      },
      {
        behind: ['/p/1.jpg', '/p/3.jpg'],
        behindHeld: [false, true],
        date: '2027-01-15',
        label:
          'Friday January 15, 3 series · 1 finale · all of Andor S2 out: Bosch, Andor, Cobra Kai, waiting for the full season',
        lead: 'Bosch',
        leadHeld: false,
        mark: 'finale',
        marks: ['finale', null, 'held'],
        summary: '3 series · 1 finale · all of Andor S2 out',
        tickets: ['Bosch S5', 'Andor S2', 'Cobra Kai S3 held'],
      },
    ]);
  });
});
