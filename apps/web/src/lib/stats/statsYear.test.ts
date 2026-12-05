import { describe, expect, it } from 'vitest';

import {
  hasShareCard,
  lastCardYear,
  parseStatsYear,
  yearLabel,
  yearState,
} from './statsYear';

describe('parseStatsYear', () => {
  it.each([
    ['2000', 2000],
    ['2025', 2025],
    ['2027', 2027],
    ['1999', null],
    ['2028', null],
    ['20x5', null],
    ['02025', null],
    ['', null],
  ])('reads %s as %s (up to 2027)', (param, expected) => {
    expect(parseStatsYear(param, 2027)).toBe(expected);
  });
});

describe('yearState', () => {
  const now = new Date('2026-11-12T12:00:00Z');

  it('tells finished, current and future years apart', () => {
    expect(yearState(2025, now)).toBe('finished');
    expect(yearState(2026, now)).toBe('current');
    expect(yearState(2027, now)).toBe('future');
  });
});

describe('hasShareCard', () => {
  it('shares the year in progress from 1 December (UTC), not before', () => {
    expect(hasShareCard(2026, new Date('2026-11-30T23:59:59Z'))).toBe(false);
    expect(hasShareCard(2026, new Date('2026-12-01T00:00:00Z'))).toBe(true);
    expect(hasShareCard(2026, new Date('2026-12-31T23:59:59Z'))).toBe(true);
    expect(hasShareCard(2026, new Date('2026-01-01T00:00:00Z'))).toBe(false);
  });

  it('shares every past year, never a future one', () => {
    const november = new Date('2026-11-12T12:00:00Z');
    expect(hasShareCard(2025, november)).toBe(true);
    expect(hasShareCard(2000, november)).toBe(true);
    expect(hasShareCard(2027, november)).toBe(false);
    expect(hasShareCard(2027, new Date('2026-12-15T12:00:00Z'))).toBe(false);
  });
});

describe('lastCardYear', () => {
  it('is the year in progress in December, else the year before', () => {
    expect(lastCardYear(new Date('2026-11-30T23:59:59Z'))).toBe(2025);
    expect(lastCardYear(new Date('2026-12-01T00:00:00Z'))).toBe(2026);
    expect(lastCardYear(new Date('2027-01-01T00:00:00Z'))).toBe(2026);
  });

  it('runs on its own (the pre-paint script embeds its source)', () => {
    const embedded = new Function(`return (${lastCardYear})`)() as (
      now: Date,
    ) => number;
    expect(embedded(new Date('2026-12-06T12:00:00Z'))).toBe(2026);
  });
});

describe('yearLabel', () => {
  it('says "so far" for the year in progress', () => {
    expect(yearLabel(2026, 'current')).toBe('2026 so far');
    expect(yearLabel(2025, 'finished')).toBe('2025');
  });
});
