import type { Premiere, TvSeries } from '@tvseri.es/schemas';
import { describe, expect, it } from 'vitest';

import { countdown } from '@/components/ticket/ticketText';

import { premiereWords, ticketDate, ticketLabel } from './premiereFormat';

describe('ticketDate', () => {
  it('is the weekday, day and month', () => {
    expect(ticketDate('2026-11-12')).toBe('Thu Nov 12');
    expect(ticketDate('2026-12-02')).toBe('Wed Dec 2');
    expect(ticketDate('2027-01-08')).toBe('Fri Jan 8');
  });

  // the stub counts, the body dates: they must never say the same thing
  it('is always a date, never the stub’s words, from today to two months out', () => {
    const today = Date.UTC(2026, 10, 29);
    for (let daysAway = 0; daysAway <= 60; daysAway += 1) {
      const date = new Date(today + daysAway * 86_400_000)
        .toISOString()
        .slice(0, 10);
      const body = ticketDate(date);
      const { n, unit } = countdown(daysAway);
      const stub = `${n} ${unit}`.trim();
      expect(body).toMatch(
        /^(Sun|Mon|Tue|Wed|Thu|Fri|Sat) [A-Z][a-z]{2} \d{1,2}$/,
      );
      expect(body.toLowerCase()).not.toContain(stub.toLowerCase());
      expect(body.toLowerCase()).not.toContain(unit.toLowerCase());
    }
  });
});

const premiere = (fields: Partial<Premiere>, network?: string): Premiere => ({
  date: '2026-11-12',
  daysAway: 1,
  kind: 'season-premiere',
  seasonNumber: 2,
  series: {
    network: network ? { id: 1, logo: '', name: network } : undefined,
    title: 'Dept. Q',
  } as TvSeries,
  ...fields,
});

describe('premiereWords', () => {
  it('says what opens: whole on the lead, on a small one what its poster doesn’t', () => {
    expect(premiereWords(premiere({ seasonNumber: 6 }))).toBe('Season 6');
    expect(premiereWords(premiere({ lead: true, seasonNumber: 6 }))).toBe(
      'Season 6 premiere',
    );
    const newSeries = { kind: 'new-series', seasonNumber: 1 } as const;
    expect(premiereWords(premiere(newSeries))).toBe('New series');
    expect(premiereWords(premiere({ ...newSeries, lead: true }))).toBe(
      'Series premiere',
    );
  });
});

describe('ticketLabel', () => {
  it('reads the ticket as one line: series, season, day, service', () => {
    expect(ticketLabel(premiere({}, 'Netflix'))).toBe(
      'Dept. Q, Season 2, Thu Nov 12, on Netflix',
    );
    expect(ticketLabel(premiere({ lead: true }, 'Netflix'))).toBe(
      'Dept. Q, Season 2 premiere, Thu Nov 12, on Netflix',
    );
  });

  it('says Today on the day, and leaves out an unknown service', () => {
    expect(ticketLabel(premiere({ daysAway: 0, kind: 'new-series' }))).toBe(
      'Dept. Q, New series, Today, Thu Nov 12',
    );
  });
});
