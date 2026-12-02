import type { ComingUpItem } from '@tvseri.es/schemas';
import { describe, expect, it } from 'vitest';
import { formatAirWeekdayDate } from '@/lib/format/airDate';

import { countdown, monthsBetween, ticketText } from './ticketText';

const item = (over: Partial<ComingUpItem>): ComingUpItem => ({
  date: '2026-11-11',
  daysToGo: 2,
  episode: 1,
  kind: 'season-premiere',
  onWatchlist: false,
  posterImage: '',
  provider: null,
  release: 'weekly',
  season: 3,
  seriesId: 1,
  slug: 'x',
  title: 'X',
  ...over,
});

describe('countdown', () => {
  it('counts days under two weeks, weeks after', () => {
    expect(countdown(2)).toEqual({ n: '2', unit: 'Days' });
    expect(countdown(1)).toEqual({ n: '1', unit: 'Day' });
    expect(countdown(13)).toEqual({ n: '13', unit: 'Days' });
    expect(countdown(20)).toEqual({ n: '3', unit: 'Weeks' });
    expect(countdown(30)).toEqual({ n: '4', unit: 'Weeks' });
    expect(countdown(0)).toEqual({ n: '', unit: 'Today' });
    expect(countdown(120)).toEqual({ n: '4', unit: 'Months' });
    expect(countdown(-2)).toEqual({ n: '', unit: 'Aired' });
  });

  // the stub counts, the body's date line dates (`Ticket`): never the same words
  it('never says what the date line says, from today to two months out', () => {
    const today = Date.UTC(2026, 10, 29);
    for (let daysToGo = 0; daysToGo <= 60; daysToGo += 1) {
      const date = new Date(today + daysToGo * 86_400_000)
        .toISOString()
        .slice(0, 10);
      const body = formatAirWeekdayDate(date, today);
      const { unit } = countdown(daysToGo);
      expect(body).toMatch(
        /^((Sun|Mon|Tue|Wed|Thu|Fri|Sat) [A-Z][a-z]{2} \d{1,2}|[A-Z][a-z]{2} \d{1,2}, \d{4})$/,
      );
      expect(body.toLowerCase()).not.toContain(unit.toLowerCase());
    }
  });
});

describe('ticketText', () => {
  it('premieres name the season and how it airs', () => {
    expect(ticketText(item({}))).toEqual({
      badge: null,
      kind: 'premiere',
      label: 'Season 3 premiere',
      note: 'Weekly',
    });
    expect(ticketText(item({ release: 'full-season' })).note).toBe(
      'Full season',
    );
  });

  it('a returning show says how long it was away', () => {
    expect(
      ticketText(item({ release: null }), { backAfterMonths: 9 }).note,
    ).toBe('Back after 9 months');
  });

  it('finales and episodes carry the code', () => {
    expect(
      ticketText(
        item({ episode: 5, kind: 'season-finale', release: null, season: 4 }),
      ),
    ).toEqual({
      badge: 'S04E05',
      kind: 'finale',
      label: 'Season finale',
      note: null,
    });
    expect(
      ticketText(item({ episode: 3, kind: 'episode', season: 2 })),
    ).toEqual({
      badge: 'S02E03',
      kind: 'episode',
      label: null,
      note: 'Weekly',
    });
  });

  it('a calendar ticket says how many of its episodes air that day', () => {
    expect(
      ticketText(item({ release: 'full-season' }), { episodes: 6 }).note,
    ).toBe('Full season · all 6');
    expect(
      ticketText(item({ kind: 'episode' }), { code: 'S02E43', episodes: 2 }),
    ).toMatchObject({ badge: 'S02E43', note: '2 episodes' });
  });

  it('a waiting ticket leads with all N out, the finale as its note', () => {
    const waiting = item({
      episode: 10,
      kind: 'season-finale',
      release: 'weekly',
      season: 4,
      waiting: { count: 10 },
    });
    expect(ticketText(waiting)).toEqual({
      badge: 'S04E10',
      kind: 'finale',
      label: 'All 10 out',
      note: 'Season finale',
    });
    expect(
      ticketText({
        ...waiting,
        waiting: { count: 10, movedFrom: '2026-12-18' },
      }).note,
    ).toBe('Moved from Dec 18');
  });

  it('a waiting season in a few drops says so', () => {
    const drops = item({
      kind: 'season-finale',
      waiting: { count: 8, movedFrom: '2026-12-11', parts: 3 },
    });
    expect(ticketText(drops)).toMatchObject({
      label: 'All 8 out',
      note: 'In 3 parts',
    });
  });

  it('a waiting ticket without its season’s episodes says Season finale', () => {
    expect(
      ticketText(
        item({
          episode: 10,
          kind: 'season-finale',
          season: 4,
          waiting: { count: null },
        }),
      ),
    ).toMatchObject({ kind: 'finale', label: 'Season finale', note: null });
  });

  it('measures the wait in months', () => {
    expect(monthsBetween(Date.UTC(2026, 3, 16), '2027-01-07')).toBe(9);
  });
});
