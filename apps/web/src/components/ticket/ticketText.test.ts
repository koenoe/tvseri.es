import type { ComingUpItem } from '@tvseri.es/schemas';
import { describe, expect, it } from 'vitest';
import { formatAirWeekdayDate } from '@/lib/format/airDate';

import {
  countdown,
  monthsBetween,
  releaseLabel,
  ticketText,
} from './ticketText';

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

  // Tulsa King S4: ten weekly episodes, all out Fri Dec 18
  const ALL_OUT = { count: 10, date: '2026-12-18' };

  it('a weekly episode names the day all of its season is out', () => {
    expect(
      ticketText(
        item({
          allOut: ALL_OUT,
          date: '2026-12-04',
          episode: 8,
          kind: 'episode',
          season: 4,
        }),
      ),
    ).toEqual({
      badge: 'S04E08',
      kind: 'episode',
      label: null,
      note: 'Weekly until Dec 18',
    });
  });

  it('a weekly premiere names it too', () => {
    expect(
      ticketText(item({ allOut: { count: 8, date: '2027-01-24' } })).note,
    ).toBe('Weekly until Jan 24');
  });

  it('keeps plain Weekly while the day all of it is out isn’t dated', () => {
    expect(ticketText(item({ episode: 3, kind: 'episode' })).note).toBe(
      'Weekly',
    );
  });

  it('the ticket of the day all of it is out leads with all N out, the finale as its note', () => {
    const finale = item({
      allOut: ALL_OUT,
      date: '2026-12-18',
      episode: 10,
      kind: 'season-finale',
      release: null,
      season: 4,
    });
    expect(ticketText(finale)).toEqual({
      badge: 'S04E10',
      kind: 'finale',
      label: 'All 10 out',
      note: 'Season finale',
    });
    // two episodes on the last day: the ticket's is the first of them
    expect(
      ticketText({ ...finale, episode: 9, kind: 'episode', release: 'weekly' }),
    ).toMatchObject({ badge: 'S04E09', kind: 'finale', label: 'All 10 out' });
  });

  it('a finale the rule doesn’t date stays a season finale', () => {
    expect(
      ticketText(
        item({ date: '2026-12-18', episode: 10, kind: 'season-finale' }),
      ),
    ).toMatchObject({ label: 'Season finale', note: null });
  });

  it('a waiting ticket says the same, or where its day moved from', () => {
    const waiting = item({
      allOut: ALL_OUT,
      date: '2026-12-18',
      episode: 10,
      kind: 'season-finale',
      season: 4,
      waiting: {},
    });
    expect(ticketText(waiting)).toEqual({
      badge: 'S04E10',
      kind: 'finale',
      label: 'All 10 out',
      note: 'Season finale',
    });
    expect(
      ticketText({ ...waiting, waiting: { movedFrom: '2026-12-11' } }).note,
    ).toBe('Moved from Dec 11');
  });

  it('a season in a few drops says so', () => {
    const drops = item({
      allOut: { count: 8, date: '2026-12-18', parts: 3 },
      date: '2026-12-18',
      kind: 'season-finale',
      waiting: { movedFrom: '2026-12-11' },
    });
    expect(ticketText(drops)).toMatchObject({
      label: 'All 8 out',
      note: 'In 3 parts',
    });
  });

  it('a waiting ticket without its season’s episodes says Season finale', () => {
    expect(
      ticketText(
        item({ episode: 10, kind: 'season-finale', season: 4, waiting: {} }),
      ),
    ).toMatchObject({ kind: 'finale', label: 'Season finale', note: null });
  });

  it('measures the wait in months', () => {
    expect(monthsBetween(Date.UTC(2026, 3, 16), '2027-01-07')).toBe(9);
  });
});

describe('releaseLabel', () => {
  it('names the release, or nothing when unknown', () => {
    expect(releaseLabel('weekly')).toBe('Weekly');
    expect(releaseLabel('full-season')).toBe('Full season');
    expect(releaseLabel(null)).toBeNull();
  });
});
