import { describe, expect, it } from 'vitest';

import { viewerTimeZone } from '@/lib/format/viewerZone';

import { lastWeekend, toMarkWhen, whenLabel } from './when';

// Local time: these tests run in the machine's zone, as the browser does,
// and pass it as the browser passes its own.
const ZONE = viewerTimeZone();
const at = (y: number, m: number, d: number, h = 21, min = 40) =>
  new Date(y, m - 1, d, h, min).getTime();

describe('lastWeekend', () => {
  it('is the Saturday of the weekend that is over', () => {
    // Thu 12 Nov 2026 → Sat 7 Nov
    expect(lastWeekend(at(2026, 11, 12), ZONE)).toEqual(new Date(2026, 10, 7));
    // Sat 14 Nov: today's weekend isn't over either → Sat 7 Nov
    expect(lastWeekend(at(2026, 11, 14), ZONE)).toEqual(new Date(2026, 10, 7));
    // Sun 15 Nov: this weekend isn't over yet → Sat 7 Nov
    expect(lastWeekend(at(2026, 11, 15), ZONE)).toEqual(new Date(2026, 10, 7));
    // Mon 16 Nov → Sat 14 Nov
    expect(lastWeekend(at(2026, 11, 16), ZONE)).toEqual(new Date(2026, 10, 14));
  });
});

describe('toMarkWhen', () => {
  const now = at(2026, 11, 12);

  it('Yesterday is the same time a day earlier', () => {
    expect(toMarkWhen({ kind: 'yesterday' }, now, ZONE)).toEqual({
      kind: 'date',
      watchedAt: at(2026, 11, 11),
    });
  });

  it('a picked day and Last weekend are 21:00 that day, never in the future', () => {
    expect(toMarkWhen({ kind: 'weekend' }, now, ZONE)).toEqual({
      kind: 'date',
      watchedAt: at(2026, 11, 7, 21, 0),
    });
    const morning = at(2026, 11, 12, 9, 0);
    expect(
      toMarkWhen({ day: new Date(2026, 10, 12), kind: 'day' }, morning, ZONE),
    ).toEqual({ kind: 'date', watchedAt: morning });
  });

  it('Just now and I don’t remember leave the date to the server', () => {
    expect(toMarkWhen({ kind: 'now' }, now, ZONE)).toEqual({ kind: 'now' });
    expect(toMarkWhen({ kind: 'unknown' }, now, ZONE)).toEqual({
      kind: 'unknown',
    });
  });

  it('release dates carry the browser’s offset', () => {
    expect(toMarkWhen({ kind: 'release' }, now, ZONE)).toEqual({
      kind: 'release',
      tzOffsetMinutes: new Date(now).getTimezoneOffset(),
    });
  });
});

describe('labels', () => {
  const now = at(2026, 11, 12);

  it('names every choice', () => {
    expect(whenLabel({ kind: 'now' }, now, ZONE)).toBe('Just now');
    expect(whenLabel({ kind: 'yesterday' }, now, ZONE)).toBe('Yesterday');
    expect(whenLabel({ kind: 'weekend' }, now, ZONE)).toBe('Last weekend');
    expect(whenLabel({ kind: 'release' }, now, ZONE)).toBe('On release day');
    expect(whenLabel({ kind: 'unknown' }, now, ZONE)).toBe(
      'I don’t remember when',
    );
    expect(
      whenLabel({ day: new Date(2026, 10, 3), kind: 'day' }, now, ZONE),
    ).toBe('Nov 3');
  });
});

describe('in the zone passed, whatever the runtime’s', () => {
  const zone = 'America/New_York';
  // Wed 11 Nov 2026, 21:40 in New York (EST, UTC-5)
  const now = Date.parse('2026-11-12T02:40:00Z');

  it('Yesterday is the same New York time a day earlier', () => {
    expect(toMarkWhen({ kind: 'yesterday' }, now, zone)).toEqual({
      kind: 'date',
      watchedAt: Date.parse('2026-11-11T02:40:00Z'),
    });
  });

  it('Last weekend is Sat 7 Nov, its midnight and 21:00 in New York', () => {
    expect(lastWeekend(now, zone)).toEqual(
      new Date(Date.parse('2026-11-07T05:00:00Z')),
    );
    expect(toMarkWhen({ kind: 'weekend' }, now, zone)).toEqual({
      kind: 'date',
      watchedAt: Date.parse('2026-11-08T02:00:00Z'),
    });
  });

  it('release dates carry New York’s offset, as `getTimezoneOffset()` does', () => {
    expect(toMarkWhen({ kind: 'release' }, now, zone)).toEqual({
      kind: 'release',
      tzOffsetMinutes: 300,
    });
    expect(toMarkWhen({ kind: 'release' }, now, 'UTC')).toEqual({
      kind: 'release',
      tzOffsetMinutes: 0,
    });
  });

  it('a picked day is named as New York’s day', () => {
    const day = new Date(Date.parse('2026-11-03T05:00:00Z'));
    expect(whenLabel({ day, kind: 'day' }, now, zone)).toBe('Nov 3');
  });
});
